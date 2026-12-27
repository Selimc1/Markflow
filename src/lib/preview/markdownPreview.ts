import DOMPurify from "dompurify";
import { Marked, type TokenizerAndRendererExtension, type Tokens } from "marked";
import { resolveImageSrc } from "../tauriApi";

function decodeEntities(html: string): string {
  const el = document.createElement("textarea");
  el.innerHTML = html;
  return el.value;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function slugifyHeading(text: string): string {
  // Strip tags first, then decode entities ("A &amp; B" must not become "a-amp-b").
  // Same rules as GitHub, so links copied from a GitHub table of contents work:
  // `_` is kept and every space becomes its own `-` ("A & B" -> "a--b").
  return decodeEntities(text.replace(/<[^>]+>/g, ""))
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

/** Finds the id a `#fragment` points to; `a-b` also matches GitHub's `a--b`. */
export function matchAnchorId(fragment: string, ids: string[]): string | null {
  let wanted = fragment.replace(/^#/, "");
  try {
    wanted = decodeURIComponent(wanted);
  } catch {
    // keep the raw form
  }
  if (ids.includes(wanted)) return wanted;
  const loose = (id: string) => id.toLowerCase().replace(/-+/g, "-");
  return ids.find((id) => loose(id) === loose(wanted)) ?? null;
}

/** Keeps letters of every alphabet, so `[^ö]` and `[^ü]` get different ids. */
function footnoteAnchor(id: string): string {
  return id.replace(/[^\p{L}\p{N}_-]/gu, (ch) => `-${ch.codePointAt(0)!.toString(16)}-`);
}

/**
 * YAML frontmatter (`---\nkey: value\n---`) at the very start of a document.
 */
function extractFrontmatter(markdown: string): {
  frontmatterHtml: string;
  body: string;
} {
  const match = /^---[ \t]*\r?\n([\s\S]+?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(markdown);
  if (!match) return { frontmatterHtml: "", body: markdown };

  const lines = match[1].split(/\r?\n/).filter((l) => l.trim().length > 0);
  // Require at least one `key: value` pair so normal `---` dividers are not mistaken for YAML
  if (!lines.some((l) => /^[a-zA-Z0-9_.-]+\s*:/.test(l))) {
    return { frontmatterHtml: "", body: markdown };
  }

  const rows = lines
    .map((line) => {
      const idx = line.indexOf(":");
      if (idx === -1) {
        return `<div class="mf-fm-row"><span class="mf-fm-val">${escapeHtml(line.trim())}</span></div>`;
      }
      const key = line.slice(0, idx).trim();
      const val = line.slice(idx + 1).trim();
      return `<div class="mf-fm-row"><span class="mf-fm-key">${escapeHtml(key)}</span><span class="mf-fm-val">${escapeHtml(val)}</span></div>`;
    })
    .join("");

  const frontmatterHtml = `<details class="mf-frontmatter" open><summary>Properties</summary><div class="mf-fm-grid">${rows}</div></details>\n`;
  return {
    frontmatterHtml,
    body: markdown.slice(match[0].length),
  };
}

/**
 * Block-level display math extension for `marked`:
 * Handles `$$\n...\n$$`, single-line `$$...$$`, `\[\n...\n\]`, and single-line `\[...\]`
 * with 0–3 leading spaces (4+ leading spaces remain CommonMark indented code blocks).
 */
const blockMathExtension: TokenizerAndRendererExtension = {
  name: "blockMath",
  level: "block",
  start(src: string) {
    const match = /^ {0,3}(?:\$\$|\\\[)/m.exec(src);
    return match ? match.index : undefined;
  },
  tokenizer(src: string) {
    // 1. Multi-line $$ ... $$
    const multiDollar = /^ {0,3}\$\$[ \t]*\r?\n([\s\S]+?)\r?\n {0,3}\$\$[ \t]*(?:\r?\n|$)/.exec(
      src
    );
    if (multiDollar && multiDollar[1].trim()) {
      return { type: "blockMath", raw: multiDollar[0], text: multiDollar[1] };
    }

    // 2. Single-line $$expr$$
    const singleDollar =
      /^ {0,3}\$\$((?:\\\$|(?!\$\$)[^\r\n])+?)(?<!\\)\$\$[ \t]*(?:\r?\n|$)/.exec(src);
    if (singleDollar && singleDollar[1].trim()) {
      return { type: "blockMath", raw: singleDollar[0], text: singleDollar[1] };
    }

    // 3. Multi-line \[ ... \]
    const multiBracket =
      /^ {0,3}\\\[[ \t]*\r?\n([\s\S]+?)\r?\n {0,3}\\\][ \t]*(?:\r?\n|$)/.exec(src);
    if (multiBracket && multiBracket[1].trim()) {
      return { type: "blockMath", raw: multiBracket[0], text: multiBracket[1] };
    }

    // 4. Single-line \[expr\]
    const singleBracket =
      /^ {0,3}\\\[((?:(?!\\\])[^\r\n])+?)\\\][ \t]*(?:\r?\n|$)/.exec(src);
    if (singleBracket && singleBracket[1].trim()) {
      return { type: "blockMath", raw: singleBracket[0], text: singleBracket[1] };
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
 * Handles `$expr$`, `$$expr$$`, `\(expr\)`, and `\[expr\]` inside paragraphs/tables.
 */
const inlineMathExtension: TokenizerAndRendererExtension = {
  name: "inlineMath",
  level: "inline",
  start(src: string) {
    const match = /(?<!\\)\$|\\\(|\\\[/.exec(src);
    return match ? match.index : undefined;
  },
  tokenizer(src: string) {
    // Inline display math: $$expr$$
    const displayDollar = /^\$\$((?:\\\$|(?!\$\$)[^\r\n])+?)(?<!\\)\$\$/.exec(src);
    if (displayDollar && displayDollar[1].trim()) {
      return { type: "inlineMath", raw: displayDollar[0], text: displayDollar[1], display: true };
    }

    // Inline display math: \[expr\]
    // `\[text\](url)` is an escaped link, not math.
    const displayBracket = /^\\\[((?:(?!\\\])[^\r\n])+?)\\\](?![([])/.exec(src);
    if (displayBracket && displayBracket[1].trim()) {
      return {
        type: "inlineMath",
        raw: displayBracket[0],
        text: displayBracket[1],
        display: true,
      };
    }

    // Inline math: \(expr\)
    const inlineParen = /^\\\(((?:(?!\\\))[^\r\n])+?)\\\)/.exec(src);
    if (inlineParen && inlineParen[1].trim()) {
      return { type: "inlineMath", raw: inlineParen[0], text: inlineParen[1], display: false };
    }

    // Inline math: $expr$ (no leading/trailing whitespace, honors escaped \$)
    // A digit after the closing $ means money ("$5-$10"), not a formula.
    const inlineDollar = /^\$(?!\s)((?:\\\$|[^$\r\n])+?)(?<!\\)\$(?!\d)/.exec(src);
    if (inlineDollar && !/\s$/.test(inlineDollar[1])) {
      return { type: "inlineMath", raw: inlineDollar[0], text: inlineDollar[1], display: false };
    }

    return undefined;
  },
  renderer(token) {
    const { text, display } = token as unknown as { text: string; display: boolean };
    const cls = display ? "mf-math-block" : "mf-math-inline";
    return `<span class="${cls}" data-mf-math="${encodeURIComponent(text)}" data-mf-display="${display ? "true" : "false"}"></span>`;
  },
};

/**
 * Footnotes (`[^id]` references and `[^id]: definition` blocks).
 */
const footnoteDefExtension: TokenizerAndRendererExtension = {
  name: "footnoteDef",
  level: "block",
  start(src: string) {
    const match = /^ {0,3}\[\^[^\s\]]+\]:/m.exec(src);
    return match ? match.index : undefined;
  },
  tokenizer(src: string) {
    // Continuation lines are indented; after a blank line, a further paragraph
    // needs four spaces (or a tab), as on GitHub.
    const match =
      /^ {0,3}\[\^([^\s\]]+)\]:[ \t]*([^\r\n]*(?:\r?\n(?: {2,}|\t)[^\r\n]*|(?:\r?\n[ \t]*)+\r?\n(?: {4}|\t)[^\r\n]*)*)(?:\r?\n|$)/.exec(
        src
      );
    if (!match) return undefined;
    const multiBlock = /\r?\n[ \t]*\r?\n/.test(match[2].trim());
    const text = match[2].replace(/\r?\n(?: {4}|\t| {2,3})/g, "\n").trim();
    return {
      type: "footnoteDef",
      raw: match[0],
      id: match[1],
      multiBlock,
      tokens: multiBlock ? this.lexer.blockTokens(text, []) : this.lexer.inline(text),
    };
  },
  renderer(token) {
    const { id, tokens, multiBlock } = token as unknown as {
      id: string;
      tokens: Tokens.Generic[];
      multiBlock: boolean;
    };
    const safeId = footnoteAnchor(id);
    const body = multiBlock ? this.parser.parse(tokens) : this.parser.parseInline(tokens);
    return `<div class="mf-footnote-def" id="fn-${safeId}"><span class="mf-footnote-label">[${escapeHtml(id)}]</span> ${body}</div>\n`;
  },
};

/** Ids that have a definition; `[^x]` without one stays plain text, as on GitHub. */
export function collectFootnoteIds(markdown: string): Set<string> {
  return new Set([...markdown.matchAll(/^[ \t>]*\[\^([^\s\]]+)\]:/gm)].map((m) => m[1]));
}

const createFootnoteRefExtension = (defined: Set<string>): TokenizerAndRendererExtension => ({
  name: "footnoteRef",
  level: "inline",
  start(src: string) {
    const match = /\[\^[^\s\]]+\]/.exec(src);
    return match ? match.index : undefined;
  },
  tokenizer(src: string) {
    const match = /^\[\^([^\s\]]+)\](?!:)/.exec(src);
    if (!match || !defined.has(match[1])) return undefined;
    return {
      type: "footnoteRef",
      raw: match[0],
      id: match[1],
    };
  },
  renderer(token) {
    const { id } = token as unknown as { id: string };
    const safeId = footnoteAnchor(id);
    return `<sup class="mf-footnote-ref"><a href="#fn-${safeId}">[${escapeHtml(id)}]</a></sup>`;
  },
});

const CALLOUT_LABELS: Record<string, string> = {
  note: "Note",
  tip: "Tip",
  important: "Important",
  warning: "Warning",
  caution: "Caution",
};

export function renderMarkdownToHtml(
  markdown: string,
  baseFilePath: string | null = null
): string {
  const { frontmatterHtml, body } = extractFrontmatter(markdown);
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
      blockquote({ tokens }: Tokens.Blockquote): string {
        const innerHtml = this.parser.parse(tokens);
        const calloutMatch =
          /^<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:<br\s*\/?>|\r?\n)?([\s\S]*?)<\/p>([\s\S]*)$/i.exec(
            innerHtml.trim()
          );
        if (calloutMatch) {
          const kind = calloutMatch[1].toLowerCase();
          const label = CALLOUT_LABELS[kind] ?? kind;
          const firstParaRest = calloutMatch[2].trim();
          const restBlocks = calloutMatch[3];
          const firstParaHtml = firstParaRest ? `<p>${firstParaRest}</p>` : "";
          return `<div class="mf-callout mf-callout-${kind}"><div class="mf-callout-title">${label}</div><div class="mf-callout-body">${firstParaHtml}${restBlocks}</div></div>\n`;
        }
        return `<blockquote>\n${innerHtml}</blockquote>\n`;
      },
    },
  });

  const extensions: TokenizerAndRendererExtension[] = [];
  if (body.includes("$") || body.includes("\\(") || body.includes("\\[")) {
    extensions.push(blockMathExtension, inlineMathExtension);
  }
  if (body.includes("[^")) {
    extensions.push(
      footnoteDefExtension,
      createFootnoteRefExtension(collectFootnoteIds(body))
    );
  }
  if (extensions.length > 0) {
    instance.use({ extensions });
  }

  const rawHtml = frontmatterHtml + (instance.parse(body, { async: false }) as string);

  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    // A <style> in a document would restyle Markflow itself, and submitting a
    // <form> would navigate the window away from the app.
    FORBID_TAGS: ["style", "form"],
    ADD_ATTR: ["data-mf-math", "data-mf-display", "loading", "open"],
    // macOS/Linux local images are asset://localhost/... (Windows uses
    // http://asset.localhost): the default URI allow-list drops asset: and blob:.
    ALLOWED_URI_REGEXP:
      /^(?:(?:(?:f|ht)tps?|mailto|tel|asset|blob):|[^a-z]|[a-z+.-]+(?:[^a-z+.\-:]|$))/i,
  });
}
