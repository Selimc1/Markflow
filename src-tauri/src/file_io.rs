use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::Write;
use std::path::PathBuf;

#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MarkdownFile {
    pub path: String,
    pub name: String,
    pub content: String,
    pub line_ending: String,
    pub has_bom: bool,
    pub stamp: Option<String>,
}

/// Changes whenever another program rewrites the file: modification time + size.
fn stamp_of(path: &std::path::Path) -> Option<String> {
    let meta = fs::metadata(path).ok()?;
    let modified = meta.modified().ok()?.duration_since(std::time::UNIX_EPOCH).ok()?;
    Some(format!("{}-{}", modified.as_nanos(), meta.len()))
}

#[tauri::command]
pub fn file_stamp(path: String) -> Option<String> {
    stamp_of(std::path::Path::new(&path))
}

fn detect_line_ending(text: &str) -> &'static str {
    let mut crlf_count = 0usize;
    let mut lf_count = 0usize;
    let mut cr_count = 0usize;

    let bytes = text.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        match bytes[i] {
            b'\r' => {
                if i + 1 < bytes.len() && bytes[i + 1] == b'\n' {
                    crlf_count += 1;
                    i += 2;
                    continue;
                } else {
                    cr_count += 1;
                }
            }
            b'\n' => lf_count += 1,
            _ => {}
        }
        i += 1;
    }

    if crlf_count >= lf_count && crlf_count >= cr_count && crlf_count > 0 {
        "crlf"
    } else if cr_count > lf_count && cr_count > 0 {
        "cr"
    } else {
        "lf"
    }
}

/// Splits text into lines, each with its own terminator ("" for the last one).
fn split_lines(text: &str) -> Vec<(&str, &str)> {
    let mut lines = Vec::new();
    let mut rest = text;
    while let Some(i) = rest.find(['\r', '\n']) {
        let len = if rest[i..].starts_with("\r\n") { 2 } else { 1 };
        lines.push((&rest[..i], &rest[i..i + len]));
        rest = &rest[i + len..];
    }
    lines.push((rest, ""));
    lines
}

/// Writes `normalized` (LF only) with `ending`. When the file on disk mixes
/// line endings, lines that were not edited keep the terminator they had.
fn apply_line_endings(normalized: &str, previous: &str, ending: &str) -> String {
    let old = split_lines(previous);
    let mixed = old.iter().any(|(_, e)| !e.is_empty() && *e != ending);
    if !mixed {
        return if ending == "\n" { normalized.to_string() } else { normalized.replace('\n', ending) };
    }

    let new: Vec<&str> = normalized.split('\n').collect();
    let text_of = |i: usize| old[i].0.trim_start_matches('\u{feff}');
    let max = new.len().min(old.len());
    let prefix = (0..max).take_while(|&i| new[i] == text_of(i)).count();
    let suffix = (0..max - prefix)
        .take_while(|&i| new[new.len() - 1 - i] == text_of(old.len() - 1 - i))
        .count();

    let mut out = String::with_capacity(normalized.len() + new.len());
    for (i, line) in new.iter().enumerate() {
        out.push_str(line);
        if i + 1 == new.len() {
            break;
        }
        let old_index = if i < prefix || new.len() == old.len() {
            Some(i)
        } else if i >= new.len() - suffix {
            Some(old.len() - (new.len() - i))
        } else {
            None
        };
        let kept = old_index.map(|k| old[k].1).filter(|e| !e.is_empty());
        out.push_str(kept.unwrap_or(ending));
    }
    out
}

#[tauri::command]
pub fn read_markdown_file(path: String) -> Result<MarkdownFile, String> {
    let path_buf = PathBuf::from(&path);
    // Taken before reading: a write in between then shows up as a change.
    let stamp = stamp_of(&path_buf);
    let raw_bytes = fs::read(&path_buf).map_err(|e| e.to_string())?;

    let (has_bom, text_bytes) = if raw_bytes.starts_with(&[0xEF, 0xBB, 0xBF]) {
        (true, &raw_bytes[3..])
    } else {
        (false, raw_bytes.as_slice())
    };

    // A renamed Office/ZIP file (e.g. a new "Excel worksheet" renamed to .md)
    // deserves a clearer message than a UTF-8 decode error. The E_ codes are
    // translated by the frontend (describeError).
    if raw_bytes.starts_with(b"PK\x03\x04") {
        return Err("E_OFFICE".to_string());
    }

    let raw_text =
        String::from_utf8(text_bytes.to_vec()).map_err(|_| "E_NOT_UTF8".to_string())?;

    let line_ending = detect_line_ending(&raw_text).to_string();

    // Normalize internal editor buffer to \n
    let normalized = raw_text.replace("\r\n", "\n").replace('\r', "\n");

    let name = path_buf
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "Untitled.md".to_string());

    Ok(MarkdownFile {
        path,
        name,
        content: normalized,
        line_ending,
        has_bom,
        stamp,
    })
}

#[tauri::command]
pub fn write_markdown_file(
    path: String,
    content: String,
    line_ending: String,
    has_bom: bool,
) -> Result<Option<String>, String> {
    let path_buf = PathBuf::from(&path);

    let normalized = content.replace("\r\n", "\n").replace('\r', "\n");
    let ending = match line_ending.as_str() {
        "crlf" => "\r\n",
        "cr" => "\r",
        _ => "\n",
    };
    let previous = fs::read(&path_buf)
        .ok()
        .and_then(|bytes| String::from_utf8(bytes).ok())
        .unwrap_or_default();
    let final_text = apply_line_endings(&normalized, &previous, ending);

    let mut out_bytes = Vec::with_capacity(final_text.len() + if has_bom { 3 } else { 0 });
    if has_bom {
        out_bytes.extend_from_slice(&[0xEF, 0xBB, 0xBF]);
    }
    out_bytes.extend_from_slice(final_text.as_bytes());

    // Atomic write: write + sync to sibling temp file, then replace target
    let parent = path_buf
        .parent()
        .ok_or_else(|| "Invalid target file path".to_string())?;
    let file_name = path_buf
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "document.md".to_string());
    let tmp_path = parent.join(format!(".markflow-tmp-{}-{file_name}", std::process::id()));

    let write_res = (|| -> std::io::Result<()> {
        let mut tmp_file = File::create(&tmp_path)?;
        tmp_file.write_all(&out_bytes)?;
        tmp_file.sync_all()?;
        Ok(())
    })();

    if let Err(err) = write_res {
        let _ = fs::remove_file(&tmp_path);
        return Err(err.to_string());
    }

    if let Err(rename_err) = fs::rename(&tmp_path, &path_buf) {
        // Fallback for platforms/filesystems where rename over existing fails
        let fallback_res = fs::copy(&tmp_path, &path_buf);
        let _ = fs::remove_file(&tmp_path);
        fallback_res.map_err(|_| rename_err.to_string())?;
    }

    Ok(stamp_of(&path_buf))
}

/// Stores an image pasted from the clipboard in `images/` next to the document
/// and returns the relative path to link to.
#[tauri::command]
pub fn save_pasted_image(doc_path: String, name: String, bytes: Vec<u8>) -> Result<String, String> {
    if name.contains(['/', '\\', ':']) || name.starts_with('.') {
        return Err("Invalid image name".to_string());
    }
    let dir = PathBuf::from(&doc_path)
        .parent()
        .map(|p| p.join("images"))
        .ok_or_else(|| "Invalid document path".to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;

    let (stem, ext) = name.rsplit_once('.').unwrap_or((name.as_str(), "png"));
    let mut file_name = format!("{stem}.{ext}");
    let mut n = 2;
    while dir.join(&file_name).exists() {
        file_name = format!("{stem}-{n}.{ext}");
        n += 1;
    }
    fs::write(dir.join(&file_name), bytes).map_err(|e| e.to_string())?;
    Ok(format!("images/{file_name}"))
}

#[tauri::command]
pub fn resolve_relative_path(base_file: String, rel_path: String) -> Option<String> {
    let base = PathBuf::from(base_file);
    let parent = base.parent()?;
    let joined = parent.join(rel_path);
    if joined.exists() {
        Some(canonical_path_string(&joined))
    } else {
        None
    }
}

/// Absolute, canonical form of `path` for the UI and asset URLs. Windows
/// verbatim prefixes are removed: `\\?\C:\x` → `C:\x` and
/// `\\?\UNC\server\share` → `\\server\share`.
pub fn canonical_path_string(path: &std::path::Path) -> String {
    let canonical = fs::canonicalize(path).unwrap_or_else(|_| {
        std::path::absolute(path).unwrap_or_else(|_| path.to_path_buf())
    });
    let text = canonical.to_string_lossy().to_string();
    if let Some(rest) = text.strip_prefix(r"\\?\UNC\") {
        format!(r"\\{rest}")
    } else if let Some(rest) = text.strip_prefix(r"\\?\") {
        rest.to_string()
    } else {
        text
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn round_trip(name: &str, original: &[u8], edit: impl Fn(String) -> String) -> Vec<u8> {
        let path = std::env::temp_dir().join(format!("markflow-test-{}-{name}.md", std::process::id()));
        fs::write(&path, original).unwrap();
        let p = path.to_string_lossy().to_string();
        let f = read_markdown_file(p.clone()).unwrap();
        write_markdown_file(p, edit(f.content), f.line_ending, f.has_bom).unwrap();
        let result = fs::read(&path).unwrap();
        fs::remove_file(&path).unwrap();
        result
    }

    #[test]
    fn unchanged_files_are_byte_identical() {
        let cases: [&[u8]; 9] = [
            b"",
            b"a\nb\n",
            b"a\r\nb\r\n",
            b"a\rb\r",
            b"no newline at end",
            b"\xEF\xBB\xBFa\r\nb",
            b"a\r\nb\nc\r\n\nd\re",
            b"\xEF\xBB\xBFa\nb\r\nc\r\n",
            "  \t sondaki bosluk  \r\n\u{00e7}\u{1f680}\n\n\n".as_bytes(),
        ];
        for (i, case) in cases.iter().enumerate() {
            assert_eq!(&round_trip(&format!("same{i}"), case, |s| s), case, "case {i}");
        }
    }

    #[test]
    fn stamp_changes_when_another_program_writes() {
        let path = std::env::temp_dir().join(format!("markflow-stamp-{}.md", std::process::id()));
        let p = path.to_string_lossy().to_string();
        let own = write_markdown_file(p.clone(), "a".into(), "lf".into(), false).unwrap();
        assert!(own.is_some());
        assert_eq!(own, file_stamp(p.clone()));
        assert_eq!(own, read_markdown_file(p.clone()).unwrap().stamp);
        fs::write(&path, "a and more").unwrap();
        assert_ne!(own, file_stamp(p.clone()));
        fs::remove_file(&path).unwrap();
        assert_eq!(None, file_stamp(p));
    }

    #[test]
    fn pasted_images_never_overwrite() {
        let dir = std::env::temp_dir().join(format!("markflow-img-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let doc = dir.join("a.md").to_string_lossy().to_string();
        let save = |n: &str| save_pasted_image(doc.clone(), n.into(), vec![1, 2]);
        assert_eq!(save("x.png").unwrap(), "images/x.png");
        assert_eq!(save("x.png").unwrap(), "images/x-2.png");
        assert!(save("../x.png").is_err());
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn edits_keep_other_line_endings() {
        let mixed = b"a\r\nb\nc\r\nd\n";
        assert_eq!(round_trip("edit", mixed, |s| s.replace('b', "B")), b"a\r\nB\nc\r\nd\n");
        assert_eq!(round_trip("insert", mixed, |s| s.replace("b\n", "b\nx\n")), b"a\r\nb\nx\r\nc\r\nd\n");
        assert_eq!(round_trip("delete", mixed, |s| s.replace("b\n", "")), b"a\r\nc\r\nd\n");
    }
}
