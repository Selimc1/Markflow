use serde::{Deserialize, Serialize};
use std::fs::{self, File};
use std::io::Write;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(default, rename_all = "camelCase")]
pub struct AppSettings {
    pub view_mode: String,      // "live" | "split" | "source"
    pub theme: String,          // "dark" | "light" | "system"
    pub language: String,       // "en" | "tr" | "" (follow the system)
    pub font_size: u32,         // 12..28
    pub max_line_width: u32,    // 0 or 560..1400
    pub show_status_bar: bool,
    pub auto_save: bool,
    pub line_numbers: bool,
    pub check_updates_on_startup: bool,
    pub restore_session: bool,
    pub show_toolbar: bool,
    pub spell_check: bool,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            view_mode: "live".to_string(),
            theme: "dark".to_string(),
            language: String::new(),
            font_size: 16,
            max_line_width: 820,
            show_status_bar: true,
            auto_save: false,
            line_numbers: false,
            check_updates_on_startup: false,
            restore_session: true,
            show_toolbar: true,
            spell_check: false,
        }
    }
}

impl AppSettings {
    fn sanitize(mut self) -> Self {
        if !matches!(self.view_mode.as_str(), "live" | "split" | "source") {
            self.view_mode = "live".to_string();
        }
        if !matches!(self.theme.as_str(), "dark" | "light" | "system") {
            self.theme = "dark".to_string();
        }
        if !matches!(self.language.as_str(), "en" | "tr") {
            self.language = String::new();
        }
        self.font_size = self.font_size.clamp(12, 28);
        if self.max_line_width != 0 {
            self.max_line_width = self.max_line_width.clamp(560, 1400);
        }
        self
    }
}

fn settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    let mut dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("Could not resolve config directory: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Could not create config directory: {e}"))?;
    dir.push("settings.json");
    Ok(dir)
}

#[tauri::command]
pub fn load_settings(app: AppHandle) -> AppSettings {
    let Ok(path) = settings_path(&app) else {
        return AppSettings::default();
    };

    let Ok(raw) = fs::read_to_string(path) else {
        return AppSettings::default();
    };

    serde_json::from_str::<AppSettings>(&raw)
        .unwrap_or_default()
        .sanitize()
}

#[tauri::command]
pub fn save_settings(app: AppHandle, settings: AppSettings) -> Result<(), String> {
    let path = settings_path(&app)?;
    let clean = settings.sanitize();
    let json = serde_json::to_string_pretty(&clean)
        .map_err(|e| format!("Failed to serialize settings: {e}"))?;

    let tmp_path = path.with_extension(format!("json.tmp-{}", std::process::id()));
    let write_res = (|| -> std::io::Result<()> {
        let mut f = File::create(&tmp_path)?;
        f.write_all(json.as_bytes())?;
        f.sync_all()?;
        Ok(())
    })();

    if let Err(err) = write_res {
        let _ = fs::remove_file(&tmp_path);
        return Err(format!("Failed to write settings: {err}"));
    }

    if fs::rename(&tmp_path, &path).is_err() {
        let res = fs::copy(&tmp_path, &path);
        let _ = fs::remove_file(&tmp_path);
        res.map_err(|e| format!("Failed to save settings: {e}"))?;
    }
    Ok(())
}
