mod file_assoc;
mod file_io;
mod settings;

use std::path::PathBuf;
use std::process::Command;
use std::sync::Mutex;
use tauri::State;

struct InitialFileState(Mutex<Vec<String>>);

#[tauri::command]
fn get_initial_files(state: State<'_, InitialFileState>) -> Vec<String> {
    state
        .0
        .lock()
        .map(|mut guard| std::mem::take(&mut *guard))
        .unwrap_or_default()
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let trimmed = url.trim();
    if !(trimmed.starts_with("https://")
        || trimmed.starts_with("http://")
        || trimmed.starts_with("mailto:"))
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
            let path = PathBuf::from(&arg);
            if path.exists() && path.is_file() {
                Some(path.to_string_lossy().to_string())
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
        .manage(InitialFileState(Mutex::new(initial_files)))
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
                    if let Ok(mut guard) = state.0.lock() {
                        guard.extend(paths.clone());
                    }
                }
                let _ = _app_handle.emit("open-file-paths", paths);
            }
        }
    });
}
