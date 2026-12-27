import { renderMarkdownToHtml } from "./preview/markdownPreview";
import { hydrateRichBlocks } from "./preview/richRenderers";

/** Renders the whole document off screen and waits for formulas, diagrams and images. */
async function renderFinished(markdown: string, basePath: string | null): Promise<HTMLElement> {
  document.getElementById("mf-print")?.remove();
  const root = document.createElement("div");
  root.id = "mf-print";
  root.className = "markdown-preview";
  root.innerHTML = renderMarkdownToHtml(markdown, basePath);
  root.querySelectorAll("img").forEach((img) => (img.loading = "eager"));
  document.body.appendChild(root);
  hydrateRichBlocks(root, "light");

  const pending = () =>
    [...root.querySelectorAll(".mf-mermaid-container:not(.mf-render-error)")].some(
      (el) => !el.querySelector("svg")
    ) ||
    [...root.querySelectorAll("[data-mf-math]")].some((el) => !el.firstChild) ||
    [...root.querySelectorAll("img")].some((img) => !img.complete);
  const deadline = Date.now() + 8000;
  while (pending() && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 60));
  }
  root.querySelectorAll(".mf-code-toolbar").forEach((el) => el.remove());
  root.querySelectorAll("details").forEach((el) => (el.open = true));
  return root;
}

/** Prints the rendered document only; the system dialog can also save a PDF. */
export async function printDocument(markdown: string, basePath: string | null): Promise<void> {
  const root = await renderFinished(markdown, basePath);
  window.addEventListener("afterprint", () => root.remove(), { once: true });
  window.print();
}

function escapeText(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
}

/** A standalone HTML page. Relative images keep their relative paths. */
export async function buildHtmlExport(markdown: string, title: string): Promise<string> {
  const root = await renderFinished(markdown, null);
  // Browsers draw MathML themselves; KaTeX's own markup would need its fonts.
  root.querySelectorAll(".katex").forEach((el) => {
    const math = el.querySelector("math");
    if (math) el.replaceWith(math);
  });
  const body = root.innerHTML;
  root.remove();

  const css: string[] = [];
  for (const sheet of document.styleSheets) {
    for (const rule of sheet.cssRules) {
      if (rule instanceof CSSStyleRule && /^:root|\.markdown-preview|\.mf-|\.tok-/.test(rule.selectorText)) {
        css.push(rule.cssText);
      }
    }
  }
  return `<!doctype html>
<html data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeText(title)}</title>
<style>
body { margin: 0; background: var(--mf-bg); color: var(--mf-text); font-family: var(--mf-sans); }
.markdown-preview { max-width: 820px; margin: 0 auto; padding: 32px 24px 80px; }
${css.join("\n")}
</style>
</head>
<body>
<article class="markdown-preview">
${body}
</article>
</body>
</html>
`;
}
