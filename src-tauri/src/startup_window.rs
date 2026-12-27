//! Creates the main window already visible, at its saved size and position.
//!
//! The window-state plugin records the state, but it can only restore it after
//! the WebView exists, which takes most of a second. Reading the file first lets
//! the window appear at once, without jumping to its place afterwards.

use serde::Deserialize;
use tauri::{App, LogicalPosition, LogicalSize, Manager, WebviewWindowBuilder};

pub const STATE_FILE: &str = "window-state.json";

#[derive(Debug, Default, Deserialize, PartialEq)]
#[serde(default)]
struct SavedState {
    width: u32,
    height: u32,
    x: i32,
    y: i32,
    prev_x: i32,
    prev_y: i32,
    maximized: bool,
}

/// A monitor's area in physical pixels.
#[derive(Clone, Copy)]
struct Area {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    scale: f64,
}

#[derive(Debug, PartialEq)]
struct Placement {
    size: LogicalSize<f64>,
    /// None: the system chooses (no known position, or that monitor is gone).
    position: Option<LogicalPosition<f64>>,
}

fn place(state: &SavedState, monitors: &[Area]) -> Option<Placement> {
    if state.width < 200 || state.height < 150 {
        return None;
    }
    // A maximized window reports the monitor's corner; its own place is prev_*.
    let (x, y) = if state.maximized { (state.prev_x, state.prev_y) } else { (state.x, state.y) };
    // Enough of the title bar must be on a screen to grab it.
    let monitor = monitors.iter().find(|m| {
        let overlap = (x + state.width as i32).min(m.x + m.width as i32) - x.max(m.x);
        overlap >= 100 && y >= m.y && y < m.y + m.height as i32 - 40
    });
    let scale = monitor.or(monitors.first()).map_or(1.0, |m| m.scale);
    Some(Placement {
        size: LogicalSize::new(state.width as f64 / scale, state.height as f64 / scale),
        position: monitor.map(|_| LogicalPosition::new(x as f64 / scale, y as f64 / scale)),
    })
}

fn load_state(app: &App) -> Option<SavedState> {
    let path = app.path().app_config_dir().ok()?.join(STATE_FILE);
    let raw = std::fs::read_to_string(path).ok()?;
    let mut all: std::collections::HashMap<String, SavedState> = serde_json::from_str(&raw).ok()?;
    all.remove("main")
}

pub fn create(app: &App) -> tauri::Result<()> {
    let config = app.config().app.windows[0].clone();
    let mut builder = WebviewWindowBuilder::from_config(app.handle(), &config)?;

    if crate::settings::load_settings(app.handle().clone()).theme == "light" {
        builder = builder.background_color(tauri::window::Color(255, 255, 255, 255));
    }
    if let Some(state) = load_state(app) {
        let monitors: Vec<Area> = app
            .available_monitors()
            .unwrap_or_default()
            .iter()
            .map(|m| Area {
                x: m.position().x,
                y: m.position().y,
                width: m.size().width,
                height: m.size().height,
                scale: m.scale_factor(),
            })
            .collect();
        if let Some(placement) = place(&state, &monitors) {
            builder = builder.inner_size(placement.size.width, placement.size.height);
            if let Some(position) = placement.position {
                builder = builder.position(position.x, position.y);
            }
        }
        builder = builder.maximized(state.maximized);
    }
    builder.build()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    const MAIN: Area = Area { x: 0, y: 0, width: 1920, height: 1080, scale: 1.25 };

    fn state(x: i32, y: i32, maximized: bool) -> SavedState {
        SavedState { width: 1000, height: 750, x, y, prev_x: 50, prev_y: 100, maximized }
    }

    #[test]
    fn restores_size_and_position_in_logical_units() {
        let p = place(&state(100, 200, false), &[MAIN]).unwrap();
        assert_eq!(p.size, LogicalSize::new(800.0, 600.0));
        assert_eq!(p.position, Some(LogicalPosition::new(80.0, 160.0)));
    }

    #[test]
    fn maximized_window_keeps_its_normal_place() {
        let p = place(&state(-8, -8, true), &[MAIN]).unwrap();
        assert_eq!(p.position, Some(LogicalPosition::new(40.0, 80.0)));
    }

    #[test]
    fn unplugged_monitor_or_bad_state_never_hides_the_window() {
        assert_eq!(place(&state(3000, 200, false), &[MAIN]).unwrap().position, None);
        assert_eq!(place(&state(100, -900, false), &[MAIN]).unwrap().position, None);
        assert_eq!(place(&SavedState::default(), &[MAIN]), None);
    }
}
