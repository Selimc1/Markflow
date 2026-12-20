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

#[tauri::command]
pub fn read_markdown_file(path: String) -> Result<MarkdownFile, String> {
    let path_buf = PathBuf::from(&path);
    let raw_bytes = fs::read(&path_buf).map_err(|e| format!("Failed to read file: {e}"))?;

    let (has_bom, text_bytes) = if raw_bytes.starts_with(&[0xEF, 0xBB, 0xBF]) {
        (true, &raw_bytes[3..])
    } else {
        (false, raw_bytes.as_slice())
    };

    // A renamed Office/ZIP file (e.g. a new "Excel worksheet" renamed to .md)
    // deserves a clearer message than a UTF-8 decode error.
    if raw_bytes.starts_with(b"PK\x03\x04") {
        return Err(
            "This is not a text file: it is a ZIP/Office document (for example a Word or Excel file) with a .md name."
                .to_string(),
        );
    }

    let raw_text = String::from_utf8(text_bytes.to_vec()).map_err(|_| {
        "This file is not UTF-8 text (it may be binary or use another encoding such as Windows-1254).".to_string()
    })?;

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
    })
}

#[tauri::command]
pub fn write_markdown_file(
    path: String,
    content: String,
    line_ending: String,
    has_bom: bool,
) -> Result<(), String> {
    let path_buf = PathBuf::from(&path);

    let normalized = content.replace("\r\n", "\n").replace('\r', "\n");
    let final_text = match line_ending.as_str() {
        "crlf" => normalized.replace('\n', "\r\n"),
        "cr" => normalized.replace('\n', "\r"),
        _ => normalized,
    };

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
        return Err(format!("Failed to write temporary file: {err}"));
    }

    if let Err(rename_err) = fs::rename(&tmp_path, &path_buf) {
        // Fallback for platforms/filesystems where rename over existing fails
        let fallback_res = fs::copy(&tmp_path, &path_buf);
        let _ = fs::remove_file(&tmp_path);
        fallback_res.map_err(|e| format!("Failed to save file ({rename_err}; fallback: {e})"))?;
    }

    Ok(())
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
