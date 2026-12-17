# Architecture Overview

This document outlines the technical architecture, performance guarantees, and cross-platform standards for **Markflow**.

---

## 1. High-Level Architecture

```text
┌─────────────────────────────────────────────────────────────┐
│                 Frontend (OS Native WebView)                │
│  ┌───────────────────────┐   ┌───────────────────────────┐  │
│  │  Modern UI Shell      │   │  Hybrid Editor Engine     │  │
│  │  (Svelte 5 + CSS)     │   │  (CodeMirror 6)           │  │
│  │  • Top Bar & Tabs     │   │  • Live Preview (Decor.)  │  │
│  │  • 1-Click View Mode  │   │  • Split View (Preview)   │  │
│  │  • Settings Panel     │   │  • Source Mode (Raw)      │  │
│  └──────────┬────────────┘   └─────────────┬─────────────┘  │
│             └──────────────┬───────────────┘                │
│                            ▼ Tauri IPC (invoke / events)    │
├─────────────────────────────────────────────────────────────┤
│                   Backend (Tauri v2 / Rust)                 │
│  • Lossless File I/O (UTF-8, BOM & LF/CRLF preservation)    │
│  • OS File Association (.md "Open With")                    │
│  • Persistent App Settings (JSON in OS config dir)          │
│  • Native Dialogs & Window State Management                 │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Core Design Principles

### A. Lossless Markdown Editing (Zero Corruption)
- The editor **never** converts Markdown to HTML/AST and serializes it back to Markdown on save.
- **CodeMirror 6** operates directly on the raw Markdown document string as the single source of truth.
- In **Live Preview**, visual formatting (headings, bold/italic, checkboxes, tables, inline code, links, diagrams) is rendered using CodeMirror **ViewPlugins & Decorations**. When the cursor enters a formatted line or block, decorations yield to reveal the exact raw syntax.
- **Line endings (`\r\n` vs `\n`)** are detected on file open in Rust and preserved identically on save to avoid noisy Git diffs across operating systems.

### B. Ultra-Low RAM & CPU Budget
- **No Chromium runtime:** Relies on OS-provided WebViews via Tauri v2.
- **Zero idle CPU:** No background polling loops; UI updates are strictly event-driven.
- **Virtual scrolling:** CodeMirror 6 renders only the visible viewport, enabling smooth editing of 10,000+ line Markdown files with constant memory usage.
- **Lazy-loaded rich renderers:** Heavy renderers like **Mermaid** (diagrams) and **KaTeX** (math) are dynamically imported *only* when a document actually contains a ` ```mermaid ` fence or `$...$` math block.

### C. Cross-Platform Parity (Windows, macOS, Linux)
- **Shortcuts:** Automatically mapped (`Ctrl` on Windows/Linux, `Cmd` on macOS).
- **Window chrome & toolbars:** Modern, unified top bar that adapts gracefully to macOS traffic lights and Windows/Linux window controls.
- **File paths:** Handled via Rust `std::path::PathBuf` (never hardcoded path separators).
- **Automated Releases:** GitHub Actions matrix builds native installers for:
  - Windows: `.msi`, `.exe` (NSIS)
  - macOS: `.dmg`, `.app` (Universal / Apple Silicon + Intel)
  - Linux: `.AppImage`, `.deb`, `.rpm`

---

## 3. Planned Directory Structure

```text
.
├── src/                      # Svelte 5 + TypeScript frontend
│   ├── lib/
│   │   ├── editor/           # CodeMirror 6 setup, Live Preview decorations, themes
│   │   ├── preview/          # Split View HTML renderer + lazy Mermaid/KaTeX loaders
│   │   ├── components/       # TopBar, ViewSwitcher, SettingsModal, StatusBar
│   │   └── stores/           # Reactive document & settings state
│   ├── App.svelte
│   └── main.ts
├── src-tauri/                # Rust backend (Tauri v2)
│   ├── src/
│   │   ├── main.rs
│   │   ├── lib.rs            # Tauri commands & plugin registration
│   │   ├── file_io.rs        # Lossless read/write + line-ending detection
│   │   └── settings.rs       # Persistent user settings
│   └── tauri.conf.json
├── .github/workflows/        # Cross-platform CI/CD (Win / macOS / Linux)
├── README.md
├── README.tr.md
├── ARCHITECTURE.md
├── CONTRIBUTING.md
└── LICENSE
```
