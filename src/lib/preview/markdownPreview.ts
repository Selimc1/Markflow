import DOMPurify from "dompurify";
import { Marked, type TokenizerAndRendererExtension, type Tokens } from "marked";
import { resolveImageSrc } from "../tauriApi";

function decodeEntities(html: string): string {
  const el = document.createElement("textarea");
  el.innerHTML = html;
  return el.value;
}

function slugifyHeading(text: string): string {
  // Strip tags first, then decode entities: "A &amp; B" must slug as "a-b", not "a-amp-b".
  return decodeEntities(text.replace(/<[^>]+>/g, ""))
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

/**
 * Block-level display math extension for `marked`:
 * Handles both multi-line `$$\n...\n$$` and single-line `$$...$$` blocks with
 * 0–3 leading spaces (4+ leading spaces remain CommonMark indented code blocks).
 */
const blockMathExtension: TokenizerAndRendererExtension = {
  name: "blockMath",
  level: "block",
  start(src: string) {
    const match = /^ {0,3}\$\$/m.exec(src);
    return match ? match.index : undefined;
  },
  tokenizer(src: string) {
    // 1. Multi-line block math: $$ on its own line
    const multi = /^ {0,3}\$\$[ \t]*\r?\n([\s\S]+?)\r?\n {0,3}\$\$[ \t]*(?:\r?\n|$)/.exec(src);
    if (multi && multi[1].trim()) {
      return {
        type: "blockMath",
        raw: multi[0],
        text: multi[1],
      };
    }

    // 2. Single-line block math: $$expr$$ on its own line
    const single = /^ {0,3}\$\$((?:\\\$|(?!\$\$)[^\r\n])+?)(?<!\\)\$\$[ \t]*(?:\r?\n|$)/.exec(src);
    if (single && single[1].trim()) {
      return {
        type: "blockMath",
        raw: single[0],
        text: single[1],
      };
    }

    return undefined;
  },
  renderer(token) {
    const expr = (token as unknown as { text: string }).text;
    return `<div class="mf-math-block" data-mf-math="${encodeURIComponent(expr)}" data-mf-display="true"></div>\n`;
  },
};

/**
 * Inline math extension for `marked`:
 * Because it runs as a native `marked` inline tokenizer, links (`[x](url?$1)`),
 * autolinks, backtick code spans (any length), and `\$` escapes are already
 * consumed by `marked`'s own rules before this tokenizer sees them.
 */
const inlineMathExtension: TokenizerAndRendererExtension = {
  name: "inlineMath",
  level: "inline",
  start(src: string) {
    const match = /(?<!\\)\$/.exec(src);
    return match ? match.index : undefined;
  },
  tokenizer(src: string) {
    // Display math inside a paragraph or table cell: $$expr$$
    const display = /^\$\$((?:\\\$|(?!\$\$)[^\r\n])+?)(?<!\\)\$\$/.exec(src);
    if (display && display[1].trim()) {
      return {
        type: "inlineMath",
        raw: display[0],
        text: display[1],
        display: true,
      };
    }

    // Inline math: $expr$ (no leading/trailing whitespace, honors escaped \$)
    const inline = /^\$(?!\s)((?:\\\$|[^$\r\n])+?)(?<!\\)\$/.exec(src);
    if (inline && !/\s$/.test(inline[1])) {
      return {
        type: "inlineMath",
        raw: inline[0],
        text: inline[1],
        display: false,
      };
    }

    return undefined;
  },
  renderer(token) {
    const { text, display } = token as unknown as { text: string; display: boolean };
    const cls = display ? "mf-math-block" : "mf-math-inline";
    return `<span class="${cls}" data-mf-math="${encodeURIComponent(text)}" data-mf-display="${display ? "true" : "false"}"></span>`;
  },
};

export function renderMarkdownToHtml(
  markdown: string,
  baseFilePath: string | null = null
): string {
  const slugCounts = new Map<string, number>();
  const usedIds = new Set<string>();

  const instance = new Marked({
    gfm: true,
    breaks: false,
    renderer: {
      heading({ tokens, depth }: Tokens.Heading): string {
        const inner = this.parser.parseInline(tokens);
        const baseSlug = slugifyHeading(inner) || "section";
        let count = slugCounts.get(baseSlug) ?? 0;
        let id = count === 0 ? baseSlug : `${baseSlug}-${count}`;
        while (usedIds.has(id)) {
          count += 1;
          id = `${baseSlug}-${count}`;
        }
        slugCounts.set(baseSlug, count + 1);
        usedIds.add(id);
        return `<h${depth} id="${id}">${inner}</h${depth}>\n`;
      },
      image({ href, title, text }: Tokens.Image): string {
        const resolved = resolveImageSrc(href ?? "", baseFilePath);
        const titleAttr = title ? ` title="${title.replace(/"/g, "&quot;")}"` : "";
        const altAttr = (text ?? "").replace(/"/g, "&quot;");
        return `<img src="${resolved}" alt="${altAttr}"${titleAttr} loading="lazy" />`;
      },
    },
  });

  if (markdown.includes("$")) {
    instance.use({ extensions: [blockMathExtension, inlineMathExtension] });
  }

  const rawHtml = instance.parse(markdown, { async: false }) as string;

  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ["data-mf-math", "data-mf-display", "loading"],
    // macOS/Linux local images are asset://localhost/... (Windows uses
    // http://asset.localhost): the default URI allow-list drops asset: and blob:.
    ALLOWED_URI_REGEXP:
      /^(?:(?:(?:f|ht)tps?|mailto|tel|asset|blob):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i,
  });
}
