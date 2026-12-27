mod file_assoc;
mod file_io;
mod settings;
mod startup_window;

use std::path::PathBuf;
use std::process::Command;
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, State};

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

/// Files named on a command line; relative ones are resolved against `cwd`.
fn files_from_args(args: impl Iterator<Item = String>, cwd: &std::path::Path) -> Vec<String> {
    args.skip(1)
        .filter_map(|arg| {
            // Linux file managers pass `%U` entries as file:// URIs.
            let path = if arg.starts_with("file://") {
                tauri::Url::parse(&arg).ok()?.to_file_path().ok()?
            } else {
                cwd.join(PathBuf::from(&arg))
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

/// Hands files to the window: as an event, or through the startup list while
/// the page is still loading.
fn deliver_files(app: &AppHandle, paths: Vec<String>) {
    if paths.is_empty() {
        return;
    }
    if let Some(state) = app.try_state::<InitialFileState>() {
        if !state.1.load(std::sync::atomic::Ordering::SeqCst) {
            if let Ok(mut guard) = state.0.lock() {
                guard.extend(paths);
                return;
            }
        }
    }
    let _ = app.emit("open-file-paths", paths);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let cwd = std::env::current_dir().unwrap_or_default();
    let initial_files = files_from_args(std::env::args(), &cwd);

    let builder = tauri::Builder::default();

    // Must be the first plugin: a second launch only passes its files on.
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, argv, cwd| {
        deliver_files(app, files_from_args(argv.into_iter(), std::path::Path::new(&cwd)));
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
        }
    }));

    let builder = builder.plugin(tauri_plugin_dialog::init());

    // The updater and process plugins are desktop-only dependencies (Cargo.toml).
    #[cfg(desktop)]
    let builder = builder
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin({
            use tauri_plugin_window_state::StateFlags;
            tauri_plugin_window_state::Builder::new()
                .with_state_flags(StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED)
                .with_filename(startup_window::STATE_FILE)
                // Restored by startup_window, before the WebView is created.
                .skip_initial_state("main")
                .build()
        });

    let app = builder
        .setup(|app| {
            startup_window::create(app)?;
            Ok(())
        })
        .manage(InitialFileState(
            Mutex::new(initial_files),
            std::sync::atomic::AtomicBool::new(false),
        ))
        .invoke_handler(tauri::generate_handler![
            file_assoc::set_default_markdown_app,
            file_io::read_markdown_file,
            file_io::write_markdown_file,
            file_io::file_stamp,
            file_io::save_pasted_image,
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
            let paths: Vec<String> = urls
                .into_iter()
                .filter_map(|u| u.to_file_path().ok())
                .map(|p| p.to_string_lossy().to_string())
                .collect();

            deliver_files(_app_handle, paths);
        }
    });
}
