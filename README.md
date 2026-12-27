<p align="center">
  <img src="docs/logo.png" alt="Markflow logo" width="128" height="128" />
</p>

<h1 align="center">Markflow</h1>

<p align="center">
  <strong>A fast, lightweight and lossless Markdown editor for Windows, macOS and Linux.</strong><br />
  Write in Markdown, see it rendered as you type — without Markflow ever rewriting your file.
</p>

<p align="center">
  <a href="https://github.com/Selimc1/Markflow/releases/latest"><img src="https://img.shields.io/github/v/release/Selimc1/Markflow?style=flat-square&color=7c3aed&label=release" alt="Latest release" /></a>
  <a href="https://github.com/Selimc1/Markflow/releases"><img src="https://img.shields.io/github/downloads/Selimc1/Markflow/total?style=flat-square&color=2563eb" alt="Downloads" /></a>
  <a href="https://github.com/Selimc1/Markflow/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Selimc1/Markflow/ci.yml?branch=main&style=flat-square&label=build" alt="Build status" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/Selimc1/Markflow?style=flat-square&color=16a34a" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/platforms-Windows%20%7C%20macOS%20%7C%20Linux-475569?style=flat-square" alt="Windows, macOS and Linux" />
</p>

<p align="center">
  <a href="#download">Download</a> ·
  <a href="#features">Features</a> ·
  <a href="#keyboard-shortcuts">Shortcuts</a> ·
  <a href="#build-from-source">Build from source</a> ·
  <a href="ARCHITECTURE.md">Architecture</a> ·
  <a href="README.tr.md">Türkçe</a>
</p>

<p align="center">
  <img src="docs/preview-split.png" alt="Markflow Split View: raw Markdown on the left, rendered table, Mermaid flowchart and KaTeX formulas on the right" width="860" />
</p>

---

## Why Markflow?

Most Markdown apps either show you plain text or quietly convert your document to their own format.
Markflow does neither: the `.md` file on disk is the single source of truth, and every view is
drawn on top of it.

- 🪶 **Small and quick.** Uses your system's WebView instead of bundling Chromium — the Windows
  installer is about **4.5 MB**, and idle CPU stays near zero.
- 🔒 **Lossless.** Line endings (`LF`, `CRLF`, `CR`), UTF-8 BOM, indentation and whitespace are
  kept exactly as they were. Saves go to a temporary file first, so a crash can't leave a
  half-written document.
- 🧩 **Rich where it matters.** Tables, task lists, images, Mermaid diagrams and KaTeX math render
  in place. Mermaid and KaTeX only load when a document actually uses them.
- 🛡️ **Private.** No account, no telemetry, no background network traffic.

## Download

<p align="center">
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-windows-x64-setup.exe"><img src="https://img.shields.io/badge/Windows-Download-0078D4?style=for-the-badge&logo=data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxNiAxNiIgZmlsbD0id2hpdGUiPjxyZWN0IHg9IjAiIHk9IjAiIHdpZHRoPSI3LjUiIGhlaWdodD0iNy41Ii8+PHJlY3QgeD0iOC41IiB5PSIwIiB3aWR0aD0iNy41IiBoZWlnaHQ9IjcuNSIvPjxyZWN0IHg9IjAiIHk9IjguNSIgd2lkdGg9IjcuNSIgaGVpZ2h0PSI3LjUiLz48cmVjdCB4PSI4LjUiIHk9IjguNSIgd2lkdGg9IjcuNSIgaGVpZ2h0PSI3LjUiLz48L3N2Zz4=&logoColor=white" alt="Download for Windows" /></a>
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-macos-arm64.dmg"><img src="https://img.shields.io/badge/macOS-Apple_silicon-000000?style=for-the-badge&logo=apple&logoColor=white" alt="Download for macOS (Apple silicon)" /></a>
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-macos-x64.dmg"><img src="https://img.shields.io/badge/macOS-Intel-555555?style=for-the-badge&logo=apple&logoColor=white" alt="Download for macOS (Intel)" /></a>
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-linux-x86_64.AppImage"><img src="https://img.shields.io/badge/Linux-AppImage-E95420?style=for-the-badge&logo=linux&logoColor=white" alt="Download for Linux (AppImage)" /></a>
</p>

<p align="center">
  Also available:
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-linux-amd64.deb"><code>.deb</code></a> ·
  <a href="https://github.com/Selimc1/Markflow/releases/latest/download/Markflow-linux-x86_64.rpm"><code>.rpm</code></a> ·
  Windows <code>.msi</code> and every other file on the
  <a href="https://github.com/Selimc1/Markflow/releases/latest">release page</a>
</p>

### First launch

The installers are **not code-signed yet**, so your system will warn you the first time:

| System | What you see | What to do |
| :--- | :--- | :--- |
| **Windows** | *"Windows protected your PC"* | Click **More info › Run anyway**. |
| **macOS** | *"Markflow can't be opened"* or *"is damaged"* | Move Markflow to **Applications**, then run `xattr -cr /Applications/Markflow.app` in Terminal and open it again. |
| **Linux** | AppImage won't start | `chmod +x Markflow-linux-x86_64.AppImage` |

After that, Markflow can keep itself up to date: **Settings › Updates › Check for Updates**
downloads, verifies and installs new versions.

## Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>✍️ Three views, one click</h3>
      <b>Live Preview</b> renders as you write and reveals the raw Markdown only on the line or
      block you are editing. <b>Split View</b> puts the source and a synchronized preview side by
      side. <b>Source Mode</b> is plain Markdown with syntax highlighting. Switch with
      <code>Ctrl/Cmd + E</code>.
    </td>
    <td width="50%" valign="top">
      <h3>🧮 Diagrams and math</h3>
      <b>Mermaid</b> flowcharts, sequence diagrams and more from <code>```mermaid</code> blocks.
      <b>KaTeX</b> math with <code>$…$</code>, <code>$$…$$</code>, <code>\(…\)</code> and
      <code>\[…\]</code> — inline, in tables and in links.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>📝 Everything GitHub Markdown has</h3>
      Tables with alignment, clickable task lists, strikethrough, footnotes
      (<code>[^1]</code>), callouts (<code>&gt; [!NOTE]</code>, <code>[!TIP]</code>,
      <code>[!WARNING]</code>…), YAML front matter, reference links, autolinks and sanitized
      inline HTML such as <code>&lt;details&gt;</code> and <code>&lt;kbd&gt;</code>.
    </td>
    <td width="50%" valign="top">
      <h3>🖼️ Images that just work</h3>
      Relative paths, folders and file names with spaces or non-English characters
      (<code>../images/my%20photo.png</code>), network paths and remote images.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🗂️ Tabs and safe editing</h3>
      Open many files in tabs, each with its own undo history and scroll position. Drag and drop
      files in, use Find &amp; Replace, and turn on Auto-Save. Markflow reopens your last files,
      offers to save before closing, and notices when another program changes an open file.
    </td>
    <td width="50%" valign="top">
      <h3>🎨 Comfortable to use</h3>
      Dark, Light and System themes, adjustable font size and line width, and an English or
      Turkish interface. Set Markflow as your default <code>.md</code> app from Settings.
    </td>
  </tr>
</table>

<details>
  <summary><b>Screenshot: Live Preview</b></summary>
  <br />
  <img src="docs/preview-live.png" alt="Markflow Live Preview with a rendered table, Mermaid diagram and KaTeX math" />
</details>

## Keyboard shortcuts

| Action | Windows / Linux | macOS |
| :--- | :--- | :--- |
| New tab / Open file | `Ctrl + N` / `Ctrl + O` | `Cmd + N` / `Cmd + O` |
| Save / Save As | `Ctrl + S` / `Ctrl + Shift + S` | `Cmd + S` / `Cmd + Shift + S` |
| Reopen closed tab / Replace / Full screen | `Ctrl + Shift + T` / `Ctrl + H` / `F11` | `Cmd + Shift + T` / `Ctrl + H` / `F11` |
| Print or save as PDF | `Ctrl + P` | `Cmd + P` |
| Close tab / Next tab | `Ctrl + W` / `Ctrl + Tab` | `Cmd + W` / `Cmd + Tab` |
| Switch view (Live / Split / Source) | `Ctrl + E` | `Cmd + E` |
| Find & Replace | `Ctrl + F` | `Cmd + F` |
| Bold / Italic / Code / Strike / Link | `Ctrl + B` / `I` / `` ` `` / `Shift + X` / `K` | `Cmd + B` / `I` / `` ` `` / `Shift + X` / `K` |
| Open link in Live Preview | `Ctrl + Click` | `Cmd + Click` |
| Zoom in / out / reset | `Ctrl + +` / `-` / `0` | `Cmd + +` / `-` / `0` |
| Settings | `Ctrl + ,` | `Cmd + ,` |

## Privacy

Markflow runs entirely on your computer. Settings are stored in your system's standard app config
folder (`settings.json`). The only network traffic is:

- **Update checks you start** (Settings › Updates), plus the optional *Check on Startup* toggle,
  which is off by default. Updates are signature-verified before they are installed.
- **Remote images** (`https://…`) that a document you open links to.

## Build from source

You need [Node.js](https://nodejs.org/) 20+, [Rust](https://rustup.rs/) (stable) and the
[Tauri v2 prerequisites](https://v2.tauri.app/start/prerequisites/) for your system.

```bash
git clone https://github.com/Selimc1/Markflow.git
cd Markflow
npm install
npm run tauri dev      # run with hot reload
npm run tauri build    # build installers for your platform
```

Built with [Tauri v2](https://v2.tauri.app) and [Rust](https://www.rust-lang.org) ·
[Svelte 5](https://svelte.dev) · [CodeMirror 6](https://codemirror.net) ·
[Marked](https://marked.js.org) · [DOMPurify](https://github.com/cure53/DOMPurify) ·
[Mermaid](https://mermaid.js.org) · [KaTeX](https://katex.org).
See [ARCHITECTURE.md](ARCHITECTURE.md) for how the pieces fit together.

## Roadmap

- [x] Live Preview, Split View and Source Mode
- [x] Mermaid, KaTeX, callouts, footnotes and front matter
- [x] Tabs, drag and drop, Auto-Save, in-app updates
- [ ] Document outline (table of contents) sidebar
- [x] Reload when a file changes outside Markflow
- [x] Print, PDF and HTML export
- [ ] Code-signed installers

## Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/Selimc1/Markflow/issues), and pull
requests are welcome too — please read [CONTRIBUTING.md](CONTRIBUTING.md) first.
`test/markflow-test.md` is a checklist document that exercises every rendering feature.

## License

[MIT](LICENSE) © [Selimc1](https://github.com/Selimc1)
