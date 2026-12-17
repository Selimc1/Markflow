import DOMPurify from "dompurify";
import { Marked, type Tokens } from "marked";
import { resolveImageSrc } from "../tauriApi";

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

function preprocessMath(markdown: string): string {
  const codeBlocks: string[] = [];
  let text = markdown.replace(/```[\s\S]*?```/g, (match) => {
    const idx = codeBlocks.push(match) - 1;
    return `@@MF_CODE_BLOCK_${idx}@@`;
  });

  const inlineCodes: string[] = [];
  text = text.replace(/`[^`\n]+`/g, (match) => {
    const idx = inlineCodes.push(match) - 1;
    return `@@MF_INLINE_CODE_${idx}@@`;
  });

  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_m, expr: string) => {
    return `<div class="mf-math-block" data-mf-math="${encodeURIComponent(expr)}" data-mf-display="true"></div>`;
  });

  text = text.replace(
    /(?<!\\)\$([^\s$](?:[^$\n]*?[^\s$])?)\$/g,
    (_m, expr: string) => {
      return `<span class="mf-math-inline" data-mf-math="${encodeURIComponent(expr)}" data-mf-display="false"></span>`;
    }
  );

  text = text.replace(/@@MF_INLINE_CODE_(\d+)@@/g, (_m, idx) => inlineCodes[Number(idx)]);
  text = text.replace(/@@MF_CODE_BLOCK_(\d+)@@/g, (_m, idx) => codeBlocks[Number(idx)]);

  return text;
}

export function renderMarkdownToHtml(
  markdown: string,
  baseFilePath: string | null = null
): string {
  const slugCounts = new Map<string, number>();

  const instance = new Marked({
    gfm: true,
    breaks: false,
    renderer: {
      heading({ tokens, depth }: Tokens.Heading): string {
        const inner = this.parser.parseInline(tokens);
        const baseSlug = slugifyHeading(inner) || "section";
        const count = slugCounts.get(baseSlug) ?? 0;
        slugCounts.set(baseSlug, count + 1);
        const id = count === 0 ? baseSlug : `${baseSlug}-${count}`;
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

  const hasMath = markdown.includes("$");
  const prepared = hasMath ? preprocessMath(markdown) : markdown;
  const rawHtml = instance.parse(prepared, { async: false }) as string;

  return DOMPurify.sanitize(rawHtml, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ["data-mf-math", "data-mf-display", "loading"],
  });
}
