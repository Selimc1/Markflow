# Markflow

**The ultra-lightweight, lossless Markdown editor.** Open, read, and edit `.md` files with minimal
RAM and near-zero idle CPU on **Windows**, **macOS**, and **Linux** — rendering tables, diagrams,
math, and images without ever altering your raw Markdown structure.

[Download](#download) · [What it does](#what-it-does) · [Keyboard shortcuts](#keyboard-shortcuts) ·
[Architecture](ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md) · [Türkçe](README.tr.md)

![Markflow in Split View: raw Markdown on the left, live rendered table, Mermaid flowchart, and KaTeX formulas on the right](docs/preview-split.png)

## Download

<p align="center">
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-windows-x64-setup.exe"><img src="https://img.shields.io/badge/Windows-Download-0078D4?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxNiAxNiIgZmlsbD0id2hpdGUiPjxyZWN0IHg9IjAiIHk9IjAiIHdpZHRoPSI3LjUiIGhlaWdodD0iNy41Ii8+PHJlY3QgeD0iOC41IiB5PSIwIiB3aWR0aD0iNy41IiBoZWlnaHQ9IjcuNSIvPjxyZWN0IHg9IjAiIHk9IjguNSIgd2lkdGg9IjcuNSIgaGVpZ2h0PSI3LjUiLz48cmVjdCB4PSI4LjUiIHk9IjguNSIgd2lkdGg9IjcuNSIgaGVpZ2h0PSI3LjUiLz48L3N2Zz4=&logoColor=white" alt="Download for Windows"></a>
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-macos-arm64.dmg"><img src="https://img.shields.io/badge/macOS-Apple_silicon-000000?style=for-the-badge&logo=apple&logoColor=white" alt="Download for macOS (Apple silicon)"></a>
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-macos-x64.dmg"><img src="https://img.shields.io/badge/macOS-Intel-555555?style=for-the-badge&logo=apple&logoColor=white" alt="Download for macOS (Intel)"></a>
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-linux-x86_64.AppImage"><img src="https://img.shields.io/badge/Linux-AppImage-E95420?style=for-the-badge&logo=linux&logoColor=white" alt="Download for Linux (AppImage)"></a>
</p>

<p align="center">
  Also available: <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-linux-amd64.deb"><code>.deb</code></a> ·
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-linux-x86_64.rpm"><code>.rpm</code></a> ·
  <a href="https://github.com/Selimc1/Markflow/releases/latest">all files</a>
</p>

Markflow is free and open-source for **Windows** (`.exe` / `.msi`), **macOS** (Apple silicon and
Intel `.dmg`), and **Linux** (`.AppImage` / `.deb` / `.rpm`). Pre-built installers are published on
[GitHub Releases](https://github.com/Selimc1/Markflow/releases). Because Markflow uses the
operating system's native WebView instead of bundling Chromium, the Windows installer is **~4.4 MB**
(NSIS) / **~5.1 MB** (MSI).

Installers are not currently code-signed. On Windows, SmartScreen may show *"Windows protected your
PC"*: choose **More info › Run anyway**. On macOS, right-click the app and choose **Open** on first
launch. See the [Code signing policy](CODE_SIGNING_POLICY.md).

**Code signing:** Windows installers are being moved to code signing through the
[SignPath Foundation](https://signpath.org) open-source program (application in progress).
Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by
[SignPath Foundation](https://signpath.org).

## What it does

- **Three hybrid views, one click.** Switch instantly between **Live Preview** (formatted inline;
  raw Markdown reveals on the active cursor line or block), **Split View** (side-by-side raw editor
  and synchronized preview), and **Source Mode** (plain-text Markdown with syntax highlighting) via
  the top bar or `Ctrl/Cmd + E`.
- **100% lossless file I/O.** Your raw `.md` file is always the single source of truth — Markflow
  never converts Markdown to HTML/AST and back on save. Indentation, whitespace, UTF-8 BOM, and
  original line endings (`LF`, `CRLF`, `CR`) are preserved. Saves write to a temporary file with
  `sync_all()` before replacing the target.
- **Lazy-loaded rich content.** GFM tables, interactive task checkboxes, local relative and remote
  images, **Mermaid** diagrams, and **KaTeX** math (`$...$` and `$$...$$`). Mermaid and KaTeX are
  dynamically imported only when a document actually uses them, keeping memory minimal for plain
  Markdown files.
- **Multi-tab workspace.** Open multiple files in tabs with isolated per-tab Undo/Redo history,
  cursor selection, and scroll position. Supports native drag-and-drop, debounced Auto-Save,
  Find & Replace (`Ctrl/Cmd + F`), and unsaved-changes prompts on tab close and window exit.
- **Default `.md` app registration.** Set Markflow as your default Markdown handler directly from
  **Settings** (per-user `OpenWithProgids` + Default Apps on Windows, `.desktop` + `xdg-mime` with
  `$APPIMAGE` support on Linux, and `.app` bundle associations on macOS).
- **Modern, bilingual UI.** Dark, Light, and System themes (Mermaid diagrams re-render live on theme
  change) with instant **English** and **Türkçe** interface switching.

<details>
  <summary>Screenshot: Live Preview mode</summary>
  <br />
  <img src="docs/preview-live.png" alt="Markflow Live Preview mode showing inline table, Mermaid diagram, and KaTeX math" />
</details>

## Keyboard shortcuts

| Action | Windows / Linux | macOS |
| :--- | :--- | :--- |
| New tab / Open file | `Ctrl + N` / `Ctrl + O` | `Cmd + N` / `Cmd + O` |
| Save / Save As | `Ctrl + S` / `Ctrl + Shift + S` | `Cmd + S` / `Cmd + Shift + S` |
| Close tab / Switch tabs | `Ctrl + W` / `Ctrl + Tab` | `Cmd + W` / `Cmd + Tab` |
| Cycle view mode (Live / Split / Source) | `Ctrl + E` | `Cmd + E` |
| Find & Replace | `Ctrl + F` | `Cmd + F` |
| Bold / Italic / Code / Strike / Link | `Ctrl + B` / `I` / `` ` `` / `Shift+X` / `K` | `Cmd + B` / `I` / `` ` `` / `Shift+X` / `K` |
| Zoom in / out / reset | `Ctrl + +` / `-` / `0` | `Cmd + +` / `-` / `0` |
| Settings | `Ctrl + ,` | `Cmd + ,` |

## Privacy

Markflow runs **100% locally**. There is no telemetry, no analytics, no account system, and no
background network activity. Preferences are stored locally in your operating system's standard
application config directory (`settings.json`). If a Markdown document references remote images
(`https://...`), the WebView fetches those images when displaying the document.

Markflow only contacts the network for updates when you ask it to: **Settings › Updates › Check
for Updates** downloads a small `latest.json` from this repository's GitHub Releases. The optional
**Check on Startup** toggle (off by default) does the same once at launch. Updates are signed and
verified before they are installed.

## Status

Markflow is in active development (`0.1.x`). Core editing, lossless Rust file I/O, hybrid modes,
multi-tab state, drag-and-drop, lazy Mermaid/KaTeX rendering, and cross-platform CI/release
workflows are implemented.

Planned next:
- Document Outline (Table of Contents) sidebar
- External file-change watcher with reload banner
- Native Print / PDF and standalone HTML export
- GitHub-flavored callouts (`> [!NOTE]`, `> [!TIP]`, `> [!WARNING]`)

## From source

Requirements: [Node.js](https://nodejs.org/) 20+, [Rust](https://rustup.rs/) (stable), and the
[Tauri v2 platform prerequisites](https://v2.tauri.app/start/prerequisites/).

```bash
git clone https://github.com/Selimc1/Markflow.git
cd Markflow
npm install
npm run tauri dev      # run in development mode
npm run tauri build    # build native production installers
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for the technical overview and directory layout.

## Contributing and feedback

- Found a bug or have a feature request? Open an issue at
  [Selimc1/Markflow/issues](https://github.com/Selimc1/Markflow/issues).
- Code and documentation pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) first.

## Credits

- **Maintainer:** [Selimc1](https://github.com/Selimc1).
- **Desktop shell & backend:** [Tauri v2](https://v2.tauri.app) and [Rust](https://www.rust-lang.org).
- **Editor & UI:** [CodeMirror 6](https://codemirror.net) and [Svelte 5](https://svelte.dev).
- **Rendering:** [Marked](https://marked.js.org), [DOMPurify](https://github.com/cure53/DOMPurify),
  [Mermaid](https://mermaid.js.org), and [KaTeX](https://katex.org).

## License

Markflow is free software licensed under the MIT License ([LICENSE](LICENSE)).
