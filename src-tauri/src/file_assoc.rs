#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;
#[cfg(any(target_os = "windows", target_os = "linux"))]
use std::process::Command;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

#[cfg(target_os = "windows")]
fn run_reg(args: &[&str]) -> Result<(), String> {
    let status = Command::new("reg")
        .args(args)
        .creation_flags(CREATE_NO_WINDOW)
        .status()
        .map_err(|e| format!("Failed to invoke reg.exe: {e}"))?;

    if status.success() {
        Ok(())
    } else {
        Err(format!("reg.exe exited with status {status}"))
    }
}

#[tauri::command]
pub fn set_default_markdown_app() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let exe_path = std::env::current_exe()
            .map_err(|e| format!("Could not resolve executable path: {e}"))?;
        let exe_str = exe_path.to_string_lossy();
        let command_val = format!("\"{exe_str}\" \"%1\"");
        let icon_val = format!("\"{exe_str}\",0");

        // Register per-user ProgID (no admin privileges required)
        run_reg(&[
            "add",
            r"HKCU\Software\Classes\Markflow.Markdown",
            "/ve",
            "/d",
            "Markdown Document",
            "/f",
        ])?;
        run_reg(&[
            "add",
            r"HKCU\Software\Classes\Markflow.Markdown\DefaultIcon",
            "/ve",
            "/d",
            &icon_val,
            "/f",
        ])?;
        run_reg(&[
            "add",
            r"HKCU\Software\Classes\Markflow.Markdown\shell\open\command",
            "/ve",
            "/d",
            &command_val,
            "/f",
        ])?;

        // Register Markflow in OpenWithProgids without overwriting another app's default ProgID
        for ext in [".md", ".markdown", ".mdown", ".mkd"] {
            let open_with_key = format!(r"HKCU\Software\Classes\{ext}\OpenWithProgids");
            let _ = run_reg(&[
                "add",
                &open_with_key,
                "/v",
                "Markflow.Markdown",
                "/t",
                "REG_NONE",
                "/f",
            ]);
        }

        // Open Windows Default Apps settings so the user can confirm if Windows 10/11 locked .md
        let _ = Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", "ms-settings:defaultapps"])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn();

        Ok("windows".to_string())
    }

    #[cfg(target_os = "linux")]
    {
        // Prefer $APPIMAGE when running from an AppImage so the path stays valid after exit
        let exe_str = if let Ok(appimage) = std::env::var("APPIMAGE") {
            appimage
        } else {
            let exe_path = std::env::current_exe()
                .map_err(|e| format!("Could not resolve executable path: {e}"))?;
            exe_path.to_string_lossy().to_string()
        };
        let home = std::env::var("HOME").map_err(|_| "HOME not set".to_string())?;
        let apps_dir = std::path::PathBuf::from(home).join(".local/share/applications");
        std::fs::create_dir_all(&apps_dir)
            .map_err(|e| format!("Could not create applications dir: {e}"))?;

        let desktop_entry = format!(
            "[Desktop Entry]\nType=Application\nName=Markflow\nExec=\"{exe_str}\" %U\nMimeType=text/markdown;text/x-markdown;\nTerminal=false\nCategories=Utility;TextEditor;\n"
        );
        std::fs::write(apps_dir.join("markflow.desktop"), desktop_entry)
            .map_err(|e| format!("Failed to write desktop entry: {e}"))?;

        let status = Command::new("xdg-mime")
            .args([
                "default",
                "markflow.desktop",
                "text/markdown",
                "text/x-markdown",
            ])
            .status()
            .map_err(|e| format!("Failed to run xdg-mime: {e}"))?;
        if !status.success() {
            return Err(format!("xdg-mime exited with status {status}"));
        }

        Ok("linux".to_string())
    }

    #[cfg(target_os = "macos")]
    {
        Ok("macos".to_string())
    }
}
