# Contributing

Thank you for your interest in contributing to this project! We welcome bug reports, feature requests, documentation improvements, and pull requests.

---

## Development Setup

1. Make sure you have **Node.js (v20+)**, **Rust (stable)**, and the **Tauri v2 prerequisites** for your OS (see [README.md](README.md)).
2. Fork the repository and clone your fork:
   ```bash
   git clone https://github.com/Selimc1/Markflow.git
   cd Markflow
   ```
3. Create a feature branch:
   ```bash
   git checkout -b feat/your-feature-name
   ```
4. Install dependencies and run in dev mode:
   ```bash
   npm install
   npm run tauri dev
   ```

---

## Guidelines

- **Protect Markdown integrity:** Never introduce transformations that alter raw Markdown formatting, indentation, or line endings on open/save.
- **Keep it lightweight:** Avoid adding heavy runtime dependencies. Any optional visual renderer (e.g., diagrams, math) must be lazy-loaded.
- **Cross-platform first:** Avoid OS-specific assumptions in frontend code or Rust file paths. Always consider Windows, macOS, and Linux behavior.
- **Commit style:** Use clear, conventional commit messages when possible:
  - `feat: add split view scroll sync`
  - `fix: preserve CRLF line endings on Windows`
  - `perf: lazy-load mermaid renderer`
  - `docs: update Linux build prerequisites`

---

## Submitting a Pull Request

1. Ensure your changes build cleanly without warnings (`npm run build` and `cargo check` inside `src-tauri`).
2. Keep pull requests focused on a single concern.
3. Describe *what* changed and *why* in your PR description.
