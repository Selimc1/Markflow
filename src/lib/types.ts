export type ViewMode = "live" | "split" | "source";
export type ThemeMode = "dark" | "light" | "system";
export type Language = "en" | "tr";

export interface AppSettings {
  viewMode: ViewMode;
  theme: ThemeMode;
  language: Language;
  fontSize: number;
  maxLineWidth: number;
  showStatusBar: boolean;
  autoSave: boolean;
  lineNumbers: boolean;
  checkUpdatesOnStartup: boolean;
}

export type LineEnding = "lf" | "crlf" | "cr";

export interface MarkdownFile {
  path: string | null;
  name: string;
  content: string;
  lineEnding: LineEnding;
  hasBom: boolean;
}

export interface DocumentTab extends MarkdownFile {
  id: string;
  savedContent: string;
}

export interface EditorStats {
  line: number;
  column: number;
  words: number;
  characters: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  viewMode: "live",
  theme: "dark",
  language: "en",
  fontSize: 16,
  maxLineWidth: 820,
  showStatusBar: true,
  autoSave: false,
  lineNumbers: false,
  checkUpdatesOnStartup: false,
};

export const WELCOME_MARKDOWN = `# Welcome to Markflow

A **fast**, **ultra-lightweight**, and **lossless** Markdown editor built with Tauri v2, Rust, and CodeMirror 6.

## Try the Hybrid Modes

Click the mode switcher in the top bar (or press \`Ctrl/Cmd + E\`):

- [x] **Live Preview** — Clean document view; move your cursor onto any line or block to edit raw Markdown.
- [x] **Split View** — Side-by-side raw Markdown and synchronized visual preview.
- [x] **Source Mode** — Pure plain-text Markdown with crisp syntax highlighting.

## Tables, Diagrams & Math (Lazy-Loaded)

| Feature | Live Preview | Split View | Source Mode |
| :--- | :---: | :---: | :---: |
| Lossless Raw \`.md\` | Yes | Yes | Yes |
| Inline Visual Tables | Yes | Side Panel | Syntax Only |
| Mermaid & KaTeX | Lazy-Loaded | Lazy-Loaded | Raw Syntax |

\`\`\`mermaid
flowchart LR
    A[Raw .md File] --> B[CodeMirror 6]
    B --> C[Live Preview]
    B --> D[Split View]
    B --> E[Source Mode]
\`\`\`

Inline math like $E = mc^2$ and block formulas render automatically when present:

$$
\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}
$$

> Tip: Drag and drop any \`.md\` file into this window to open it in a new tab!
`;
