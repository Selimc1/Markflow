import { editorStrings } from "../editorStrings";
import { LanguageDescription } from "@codemirror/language";
import { languages } from "@codemirror/language-data";
import { classHighlighter, highlightTree } from "@lezer/highlight";

let mermaidPromise: Promise<typeof import("mermaid")> | null = null;
let katexPromise: Promise<typeof import("katex")> | null = null;
let lastMermaidTheme: "dark" | "default" | null = null;
let mermaidCounter = 0;

const mermaidSvgCache = new Map<string, string>();
const MAX_CACHE_ENTRIES = 60;

export async function renderMermaidSvg(
  source: string,
  theme: "dark" | "light"
): Promise<string> {
  const targetTheme = theme === "dark" ? "dark" : "default";
  const cacheKey = `${targetTheme}::${source.trim()}`;
  const cached = mermaidSvgCache.get(cacheKey);
  if (cached) return cached;

  if (!mermaidPromise) {
    mermaidPromise = import("mermaid");
  }
  const { default: mermaid } = await mermaidPromise;

  if (lastMermaidTheme !== targetTheme) {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: targetTheme,
      fontFamily: "inherit",
    });
    lastMermaidTheme = targetTheme;
  }

  mermaidCounter += 1;
  const id = `mf-mermaid-${mermaidCounter}`;
  const { svg } = await mermaid.render(id, source.trim());

  if (mermaidSvgCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = mermaidSvgCache.keys().next().value;
    if (oldestKey) mermaidSvgCache.delete(oldestKey);
  }
  mermaidSvgCache.set(cacheKey, svg);
  return svg;
}

export async function renderKatexHtml(
  expression: string,
  displayMode: boolean
): Promise<string> {
  if (!katexPromise) {
    katexPromise = Promise.all([
      import("katex"),
      import("katex/dist/katex.min.css"),
    ]).then(([mod]) => mod);
  }
  const { default: katex } = await katexPromise;

  return katex.renderToString(expression.trim(), {
    displayMode,
    throwOnError: false,
    strict: false,
  });
}

function renderMermaidIntoWrapper(
  wrapper: HTMLElement,
  source: string,
  theme: "dark" | "light"
) {
  wrapper.setAttribute("data-mf-mermaid-src", encodeURIComponent(source));
  wrapper.setAttribute("data-mf-mermaid-theme", theme);

  renderMermaidSvg(source, theme)
    .then((svg) => {
      // A newer theme switch may have re-rendered this wrapper meanwhile.
      if (!wrapper.isConnected || wrapper.getAttribute("data-mf-mermaid-theme") !== theme) return;
      wrapper.classList.remove("mf-render-error");
      wrapper.innerHTML = svg;
    })
    .catch((err) => {
      if (!wrapper.isConnected || wrapper.getAttribute("data-mf-mermaid-theme") !== theme) return;
      wrapper.classList.add("mf-render-error");
      wrapper.textContent = `${editorStrings.mermaidError}: ${String(err)}`;
    });
}

function safeDecode(encoded: string): string | null {
  try {
    return decodeURIComponent(encoded);
  } catch {
    return null;
  }
}

async function highlightCodeElement(codeEl: HTMLElement, langName: string): Promise<void> {
  const desc = LanguageDescription.matchLanguageName(languages, langName, true);
  if (!desc) return;
  const source = codeEl.textContent ?? "";
  if (!source) return;

  try {
    const support = await desc.load();
    if (!codeEl.isConnected) return;
    const tree = support.language.parser.parse(source);
    const fragment = document.createDocumentFragment();
    let pos = 0;

    highlightTree(tree, classHighlighter, (from, to, classes) => {
      if (from > pos) {
        fragment.appendChild(document.createTextNode(source.slice(pos, from)));
      }
      const span = document.createElement("span");
      span.className = classes;
      span.textContent = source.slice(from, to);
      fragment.appendChild(span);
      pos = to;
    });

    if (pos < source.length) {
      fragment.appendChild(document.createTextNode(source.slice(pos)));
    }

    codeEl.replaceChildren(fragment);
  } catch {
    // Keep plain code text on parser error
  }
}

function enhanceCodeBlocks(container: HTMLElement): void {
  const preBlocks = container.querySelectorAll<HTMLElement>("pre:not([data-mf-code-enhanced])");
  preBlocks.forEach((pre) => {
    const codeEl = pre.querySelector<HTMLElement>(":scope > code");
    if (!codeEl) return;
    pre.setAttribute("data-mf-code-enhanced", "true");

    const langMatch = /\blanguage-([a-zA-Z0-9_+-]+)/.exec(codeEl.className);
    const lang = langMatch ? langMatch[1] : "";
    const rawCode = codeEl.textContent ?? "";

    // Add sleek top-right toolbar (language badge + Copy button)
    const toolbar = document.createElement("div");
    toolbar.className = "mf-code-toolbar";

    if (lang) {
      const badge = document.createElement("span");
      badge.className = "mf-code-lang";
      badge.textContent = lang;
      toolbar.appendChild(badge);
    }

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "mf-copy-btn";
    copyBtn.textContent = editorStrings.copy;
    copyBtn.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      navigator.clipboard
        ?.writeText(rawCode)
        .then(() => {
          copyBtn.textContent = editorStrings.copied;
          copyBtn.classList.add("copied");
          setTimeout(() => {
            if (copyBtn.isConnected) {
              copyBtn.textContent = editorStrings.copy;
              copyBtn.classList.remove("copied");
            }
          }, 1500);
        })
        .catch(() => {});
    });
    toolbar.appendChild(copyBtn);
    pre.classList.add("mf-code-pre");
    pre.prepend(toolbar);

    if (lang) {
      void highlightCodeElement(codeEl, lang);
    }
  });
}

export function hydrateRichBlocks(
  container: HTMLElement,
  theme: "dark" | "light"
): void {
  // 1a. Hydrate newly parsed Mermaid code blocks
  const mermaidBlocks = container.querySelectorAll<HTMLElement>(
    "pre > code.language-mermaid"
  );
  mermaidBlocks.forEach((codeEl) => {
    const pre = codeEl.parentElement;
    if (!pre) return;
    const source = codeEl.textContent ?? "";
    if (!source.trim()) return;

    const wrapper = document.createElement("div");
    wrapper.className = "mf-mermaid-container";
    wrapper.textContent = editorStrings.rendering;
    pre.replaceWith(wrapper);
    renderMermaidIntoWrapper(wrapper, source, theme);
  });

  // 1b. Re-render existing Mermaid diagrams if theme changed
  const existingMermaid = container.querySelectorAll<HTMLElement>(
    ".mf-mermaid-container[data-mf-mermaid-src]"
  );
  existingMermaid.forEach((wrapper) => {
    if (wrapper.getAttribute("data-mf-mermaid-theme") === theme) return;
    const encoded = wrapper.getAttribute("data-mf-mermaid-src");
    if (!encoded) return;
    const source = safeDecode(encoded);
    if (source === null) return;
    renderMermaidIntoWrapper(wrapper, source, theme);
  });

  // 1c. Convert fenced math/latex/tex/katex code blocks into KaTeX placeholders
  const fencedMathBlocks = container.querySelectorAll<HTMLElement>(
    "pre > code.language-math, pre > code.language-latex, pre > code.language-tex, pre > code.language-katex"
  );
  fencedMathBlocks.forEach((codeEl) => {
    const pre = codeEl.parentElement;
    if (!pre) return;
    const expr = codeEl.textContent ?? "";
    if (!expr.trim()) return;

    const wrapper = document.createElement("div");
    wrapper.className = "mf-math-block";
    wrapper.setAttribute("data-mf-math", encodeURIComponent(expr));
    wrapper.setAttribute("data-mf-display", "true");
    pre.replaceWith(wrapper);
  });

  // 1d. Syntax-highlight remaining code blocks & add Copy button
  enhanceCodeBlocks(container);

  // 2. Hydrate KaTeX placeholders (block & inline)
  const mathNodes = container.querySelectorAll<HTMLElement>(
    "[data-mf-math]:not([data-mf-math-rendered])"
  );
  mathNodes.forEach((el) => {
    const encoded = el.getAttribute("data-mf-math");
    const displayMode = el.getAttribute("data-mf-display") === "true";
    if (!encoded) return;
    el.setAttribute("data-mf-math-rendered", "true");
    // Raw HTML in the document can carry a malformed data-mf-math value.
    const expr = safeDecode(encoded);
    if (expr === null) return;

    renderKatexHtml(expr, displayMode)
      .then((html) => {
        if (!el.isConnected) return;
        el.innerHTML = html;
      })
      .catch(() => {
        if (!el.isConnected) return;
        el.textContent = expr;
      });
  });
}
