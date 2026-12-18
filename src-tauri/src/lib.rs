mod file_assoc;
mod file_io;
mod settings;

use std::path::PathBuf;
use std::process::Command;
use std::sync::Mutex;
use tauri::State;

/// Files to open at startup. The flag turns true once the window asked for them;
/// later macOS open events are only emitted, so a WebView reload does not
/// reopen every file of the session.
struct InitialFileState(Mutex<Vec<String>>, std::sync::atomic::AtomicBool);

#[tauri::command]
fn get_initial_files(state: State<'_, InitialFileState>) -> Vec<String> {
    state.1.store(true, std::sync::atomic::Ordering::SeqCst);
    state
        .0
        .lock()
        .map(|mut guard| std::mem::take(&mut *guard))
        .unwrap_or_default()
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    let lower = trimmed.to_ascii_lowercase();
    if !(lower.starts_with("https://") || lower.starts_with("http://") || lower.starts_with("mailto:"))
    {
        return Err("Only http, https, and mailto URLs are allowed".to_string());
    }

    #[cfg(target_os = "windows")]
    let status = Command::new("rundll32")
        .args(["url.dll,FileProtocolHandler", trimmed])
        .spawn();

    #[cfg(target_os = "macos")]
    let status = Command::new("open").arg(trimmed).spawn();

    #[cfg(all(unix, not(target_os = "macos")))]
    let status = Command::new("xdg-open").arg(trimmed).spawn();

    status
        .map(|_| ())
        .map_err(|e| format!("Failed to open external URL: {e}"))
}

fn detect_cli_files() -> Vec<String> {
    std::env::args()
        .skip(1)
        .filter_map(|arg| {
            // Linux file managers pass `%U` entries as file:// URIs.
            let path = if arg.starts_with("file://") {
                tauri::Url::parse(&arg).ok()?.to_file_path().ok()?
            } else {
                PathBuf::from(&arg)
            };
            if path.is_file() {
                // Relative CLI paths (`markflow README.md`) become absolute so
                // image resolution and duplicate-tab detection work.
                Some(file_io::canonical_path_string(&path))
            } else {
                None
            }
        })
        .collect()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let initial_files = detect_cli_files();

    let builder = tauri::Builder::default().plugin(tauri_plugin_dialog::init());

    // The updater and process plugins are desktop-only dependencies (Cargo.toml).
    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init());

    let app = builder
        .manage(InitialFileState(
            Mutex::new(initial_files),
            std::sync::atomic::AtomicBool::new(false),
        ))
        .invoke_handler(tauri::generate_handler![
            file_assoc::set_default_markdown_app,
            file_io::read_markdown_file,
            file_io::write_markdown_file,
            file_io::resolve_relative_path,
            settings::load_settings,
            settings::save_settings,
            get_initial_files,
            open_external_url
        ])
        .build(tauri::generate_context!())
        .expect("error while building Markflow");

    app.run(|_app_handle, _event| {
        #[cfg(any(target_os = "macos", target_os = "ios"))]
        if let tauri::RunEvent::Opened { urls } = _event {
            use tauri::{Emitter, Manager};
            let paths: Vec<String> = urls
                .into_iter()
                .filter_map(|u| u.to_file_path().ok())
                .map(|p| p.to_string_lossy().to_string())
                .collect();

            if !paths.is_empty() {
                if let Some(state) = _app_handle.try_state::<InitialFileState>() {
                    if !state.1.load(std::sync::atomic::Ordering::SeqCst) {
                        if let Ok(mut guard) = state.0.lock() {
                            guard.extend(paths.clone());
                        }
                    }
                }
                let _ = _app_handle.emit("open-file-paths", paths);
            }
        }
    });
}
