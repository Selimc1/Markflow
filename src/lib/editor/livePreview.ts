import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import type { SyntaxNode, Tree } from "@lezer/common";
import type { DelimiterType, MarkdownConfig } from "@lezer/markdown";
import {
  Facet,
  StateEffect,
  StateField,
  type EditorState,
  type Extension,
  type Range,
  type Text,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { collectFootnoteIds, matchAnchorId, renderMarkdownToHtml } from "../preview/markdownPreview";
import { hydrateRichBlocks, renderKatexHtml, renderMermaidSvg } from "../preview/richRenderers";
import { openExternalUrl, resolveImageSrc } from "../tauriApi";
import { editorStrings } from "../editorStrings";

export interface LivePreviewContext {
  theme: "dark" | "light";
  docPath: string | null;
}

/** Called for Ctrl/Cmd+Click on any link that is not an in-document `#anchor`. */
export const livePreviewOpenLink = Facet.define<(href: string) => void>();

export const setLivePreviewContext = StateEffect.define<LivePreviewContext>();

const livePreviewContextField = StateField.define<LivePreviewContext>({
  create() {
    return { theme: "dark", docPath: null };
  },
  update(value, tr) {
    for (const effect of tr.effects) {
      if (effect.is(setLivePreviewContext)) {
        return effect.value;
      }
    }
    return value;
  },
});

/** A line that is a display-math block on its own: `$$`, `$$expr$$`, `\[`, `\]`, or `\[expr\]`. */
function isDisplayMathLine(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed === "$$" || trimmed === "\\[" || trimmed === "\\]") return true;
  const dollar = /^\$\$((?:(?!\$\$)[^\n])+)\$\$$/.exec(trimmed);
  if (dollar !== null && dollar[1].trim() !== "") return true;
  const bracket = /^\\\[((?:(?!\\\])[^\n])+)\\\]$/.exec(trimmed);
  return bracket !== null && bracket[1].trim() !== "";
}

function isRangeActiveInState(state: EditorState, from: number, to: number): boolean {
  const { selection, doc } = state;
  const nodeStartLine = doc.lineAt(from).number;
  const nodeEndLine = doc.lineAt(to).number;
  for (const range of selection.ranges) {
    const selStartLine = doc.lineAt(range.from).number;
    const selEndLine = doc.lineAt(range.to).number;
    if (selStartLine <= nodeEndLine && selEndLine >= nodeStartLine) {
      return true;
    }
  }
  return false;
}

class CheckboxWidget extends WidgetType {
  constructor(
    readonly checked: boolean,
    readonly pos: number
  ) {
    super();
  }

  eq(other: CheckboxWidget): boolean {
    return other.checked === this.checked && other.pos === this.pos;
  }

  toDOM(view: EditorView): HTMLElement {
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = this.checked;
    input.className = "cm-md-checkbox";
    input.setAttribute("aria-label", this.checked ? "Completed task" : "Incomplete task");

    input.addEventListener("mousedown", (event) => {
      event.preventDefault();
      const replacement = this.checked ? "[ ]" : "[x]";
      view.dispatch({
        changes: { from: this.pos, to: this.pos + 3, insert: replacement },
      });
    });

    return input;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

class HorizontalRuleWidget extends WidgetType {
  eq(): boolean {
    return true;
  }

  toDOM(): HTMLElement {
    const hr = document.createElement("hr");
    hr.className = "cm-md-hr";
    return hr;
  }

  ignoreEvent(): boolean {
    return false;
  }
}

class BulletWidget extends WidgetType {
  eq(): boolean {
    return true;
  }

  toDOM(): HTMLElement {
    const span = document.createElement("span");
    span.className = "cm-md-bullet";
    span.textContent = "•";
    return span;
  }

  ignoreEvent(): boolean {
    return false;
  }
}

const CALLOUT_TITLES: Record<string, string> = {
  note: "Note",
  tip: "Tip",
  important: "Important",
  warning: "Warning",
  caution: "Caution",
};

class CalloutBadgeWidget extends WidgetType {
  constructor(readonly kind: string) {
    super();
  }

  eq(other: CalloutBadgeWidget): boolean {
    return other.kind === this.kind;
  }

  toDOM(): HTMLElement {
    const span = document.createElement("span");
    span.className = `cm-md-callout-title cm-md-callout-title-${this.kind}`;
    span.textContent = CALLOUT_TITLES[this.kind] ?? this.kind;
    return span;
  }

  ignoreEvent(): boolean {
    return false;
  }
}

class CodeLangWidget extends WidgetType {
  constructor(readonly lang: string) {
    super();
  }

  eq(other: CodeLangWidget): boolean {
    return other.lang === this.lang;
  }

  toDOM(): HTMLElement {
    const span = document.createElement("span");
    span.className = "cm-md-code-lang";
    span.textContent = this.lang;
    return span;
  }

  ignoreEvent(): boolean {
    return false;
  }
}

/** Shows the decoded character of an entity (`&copy;`) or nothing at all. */
class TextWidget extends WidgetType {
  constructor(readonly text: string) {
    super();
  }

  eq(other: TextWidget): boolean {
    return other.text === this.text;
  }

  toDOM(): HTMLElement {
    const span = document.createElement("span");
    span.textContent = this.text;
    return span;
  }

  ignoreEvent(): boolean {
    return false;
  }
}

/** A void tag (`<br>`, `<img>`) inside a list item, quote or heading. */
class InlineHtmlWidget extends WidgetType {
  constructor(
    readonly html: string,
    readonly docPath: string | null
  ) {
    super();
  }

  eq(other: InlineHtmlWidget): boolean {
    return other.html === this.html && other.docPath === this.docPath;
  }

  toDOM(view: EditorView): HTMLElement {
    const span = document.createElement("span");
    span.innerHTML = renderMarkdownToHtml(this.html, this.docPath);
    span.querySelectorAll("img").forEach((img) => {
      measureWhenSettled(img, view);
    });
    return span;
  }

  ignoreEvent(): boolean {
    return false;
  }
}

class FootnoteWidget extends WidgetType {
  constructor(
    readonly id: string,
    readonly isDef: boolean
  ) {
    super();
  }

  eq(other: FootnoteWidget): boolean {
    return other.id === this.id && other.isDef === this.isDef;
  }

  toDOM(): HTMLElement {
    const el = document.createElement(this.isDef ? "span" : "sup");
    el.className = this.isDef ? "cm-md-footnote-label" : "cm-md-footnote-ref";
    el.textContent = `[${this.id}]`;
    return el;
  }

  ignoreEvent(): boolean {
    return false;
  }
}

class InlineMathWidget extends WidgetType {
  constructor(
    readonly expression: string,
    readonly display = false
  ) {
    super();
  }

  eq(other: InlineMathWidget): boolean {
    return other.expression === this.expression && other.display === this.display;
  }

  toDOM(view: EditorView): HTMLElement {
    const span = document.createElement("span");
    span.className = "cm-md-math-inline";
    span.textContent = this.expression;

    renderKatexHtml(this.expression, this.display)
      .then((html) => {
        if (!span.isConnected) return;
        span.innerHTML = html;
        view.requestMeasure();
      })
      .catch(() => {
        if (!span.isConnected) return;
        const fence = this.display ? "$$" : "$";
        span.textContent = `${fence}${this.expression}${fence}`;
      });

    return span;
  }

  ignoreEvent(): boolean {
    return false;
  }
}

/** A missing image changes height too: re-measure on error as well as on load. */
function measureWhenSettled(img: HTMLImageElement, view: EditorView): void {
  img.addEventListener("load", () => view.requestMeasure());
  img.addEventListener("error", () => view.requestMeasure());
}

class InlineImageWidget extends WidgetType {
  constructor(
    readonly src: string,
    readonly alt: string,
    readonly from: number,
    /** Target of a surrounding link (`[![alt](img)](url)`), opened with Ctrl/Cmd+Click. */
    readonly href: string | null = null
  ) {
    super();
  }

  eq(other: InlineImageWidget): boolean {
    return (
      other.src === this.src &&
      other.alt === this.alt &&
      other.from === this.from &&
      other.href === this.href
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const wrapper = document.createElement("span");
    wrapper.className = "cm-md-image-wrap";
    wrapper.title = editorStrings.editImage;

    const img = document.createElement("img");
    img.src = this.src;
    img.alt = this.alt;
    img.loading = "lazy";
    img.className = "cm-md-image";
    // The image's height is only known once it loads: let CodeMirror re-measure
    // so clicks below it still map to the right line.
    measureWhenSettled(img, view);
    wrapper.appendChild(img);

    if (this.href) {
      wrapper.classList.add("cm-md-link");
      wrapper.setAttribute("data-href", this.href);
      wrapper.title = `${this.href} (${editorStrings.linkHint})`;
    }

    wrapper.addEventListener("mousedown", (event) => {
      event.preventDefault();
      const href = this.href;
      if (href && (event.ctrlKey || event.metaKey)) {
        followLink(view, href);
        return;
      }
      view.dispatch({ selection: { anchor: this.from } });
      view.focus();
    });

    return wrapper;
  }

  ignoreEvent(): boolean {
    return true;
  }
}

/**
 * Block widgets must not carry vertical CSS margins: CodeMirror measures a
 * block widget by its border box, so margins shift every click below it onto
 * the wrong line. The spacing lives in this padded shell instead, which is
 * also clickable to start editing the block.
 */
function blockShell(inner: HTMLElement, view: EditorView, from: number): HTMLElement {
  const shell = document.createElement("div");
  shell.className = "cm-md-block-shell";
  // A diagram or formula inside a quote keeps the quote's bar.
  if (/^[ \t]*>/.test(view.state.doc.lineAt(from).text) && !inner.matches(".cm-md-table-quoted")) {
    shell.classList.add("cm-md-block-quoted");
  }
  shell.appendChild(inner);
  shell.addEventListener("mousedown", (event) => {
    event.preventDefault();
    view.dispatch({ selection: { anchor: from } });
    view.focus();
  });
  return shell;
}

class BlockTableWidget extends WidgetType {
  constructor(
    readonly rawMarkdown: string,
    readonly from: number,
    readonly docPath: string | null,
    readonly theme: "dark" | "light",
    readonly quoted = false,
    readonly html = false
  ) {
    super();
  }

  eq(other: BlockTableWidget): boolean {
    return (
      other.rawMarkdown === this.rawMarkdown &&
      other.from === this.from &&
      other.docPath === this.docPath &&
      other.theme === this.theme &&
      other.quoted === this.quoted &&
      other.html === this.html
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const wrapper = document.createElement("div");
    wrapper.className = this.quoted
      ? "cm-md-block-widget cm-md-table-widget cm-md-table-quoted markdown-preview"
      : "cm-md-block-widget cm-md-table-widget markdown-preview";
    wrapper.title = this.html ? editorStrings.editHtml : editorStrings.editTable;
    if (this.html) wrapper.classList.add("cm-md-html-widget");
    wrapper.innerHTML = renderMarkdownToHtml(this.rawMarkdown, this.docPath);
    // Cells can hold $math$ placeholders and images whose height arrives late.
    hydrateRichBlocks(wrapper, this.theme);
    wrapper.querySelectorAll("img").forEach((img) => {
      measureWhenSettled(img, view);
    });
    wrapper.querySelectorAll(".mf-math-inline, .mf-math-block").forEach((el) => {
      new MutationObserver((_records, observer) => {
        observer.disconnect();
        view.requestMeasure();
      }).observe(el, { childList: true });
    });

    return blockShell(wrapper, view, this.from);
  }

  ignoreEvent(): boolean {
    return true;
  }
}

class BlockMermaidWidget extends WidgetType {
  constructor(
    readonly source: string,
    readonly from: number,
    readonly theme: "dark" | "light"
  ) {
    super();
  }

  eq(other: BlockMermaidWidget): boolean {
    return (
      other.source === this.source &&
      other.from === this.from &&
      other.theme === this.theme
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const wrapper = document.createElement("div");
    wrapper.className = "cm-md-block-widget mf-mermaid-container";
    wrapper.title = editorStrings.editDiagram;
    wrapper.textContent = editorStrings.rendering;

    renderMermaidSvg(this.source, this.theme)
      .then((svg) => {
        if (!wrapper.isConnected) return;
        wrapper.innerHTML = svg;
        view.requestMeasure();
      })
      .catch((err) => {
        if (!wrapper.isConnected) return;
        wrapper.classList.add("mf-render-error");
        wrapper.textContent = `${editorStrings.mermaidError}: ${String(err)}`;
        view.requestMeasure();
      });

    return blockShell(wrapper, view, this.from);
  }

  ignoreEvent(): boolean {
    return true;
  }
}

class BlockMathWidget extends WidgetType {
  constructor(
    readonly expression: string,
    readonly from: number
  ) {
    super();
  }

  eq(other: BlockMathWidget): boolean {
    return other.expression === this.expression && other.from === this.from;
  }

  toDOM(view: EditorView): HTMLElement {
    const wrapper = document.createElement("div");
    wrapper.className = "cm-md-block-widget mf-math-block";
    wrapper.title = editorStrings.editMath;
    wrapper.textContent = this.expression;

    renderKatexHtml(this.expression, true)
      .then((html) => {
        if (!wrapper.isConnected) return;
        wrapper.innerHTML = html;
        view.requestMeasure();
      })
      .catch(() => {
        if (!wrapper.isConnected) return;
        wrapper.textContent = `$$\n${this.expression}\n$$`;
        view.requestMeasure();
      });

    return blockShell(wrapper, view, this.from);
  }

  ignoreEvent(): boolean {
    return true;
  }
}

const HEADING_CLASSES: Record<string, string> = {
  SetextHeading1: "cm-md-h1",
  SetextHeading2: "cm-md-h2",
  ATXHeading1: "cm-md-h1",
  ATXHeading2: "cm-md-h2",
  ATXHeading3: "cm-md-h3",
  ATXHeading4: "cm-md-h4",
  ATXHeading5: "cm-md-h5",
  ATXHeading6: "cm-md-h6",
};

function isInsideRanges(pos: number, ranges: { from: number; to: number }[]): boolean {
  for (const r of ranges) {
    if (pos >= r.from && pos <= r.to) return true;
  }
  return false;
}

function overlappingRange(
  from: number,
  to: number,
  ranges: { from: number; to: number }[]
): { from: number; to: number } | null {
  for (const r of ranges) {
    if (from < r.to && to > r.from) return r;
  }
  return null;
}

function normalizeRefLabel(label: string): string {
  return label.trim().replace(/\s+/g, " ").toLowerCase();
}

const linkReferenceCache = new WeakMap<Tree, Map<string, string>>();

/** `[label]: url` definitions, including those inside quotes and lists. */
function collectLinkReferences(state: EditorState): Map<string, string> {
  const tree = syntaxTree(state);
  const cached = linkReferenceCache.get(tree);
  if (cached) return cached;
  const refs = new Map<string, string>();
  const doc = state.doc;
  tree.iterate({
    enter(node) {
      if (node.name !== "LinkReference") {
        // Definitions only live in block containers: skip everything else.
        return /^(Document|Blockquote|BulletList|OrderedList|ListItem)$/.test(node.name);
      }
      const label = node.node.getChild("LinkLabel");
      const url = node.node.getChild("URL");
      if (!label || !url) return false;
      const rawLabel = doc.sliceString(label.from + 1, label.to - 1);
      if (rawLabel.startsWith("^")) return false;
      const key = normalizeRefLabel(rawLabel);
      if (!refs.has(key)) refs.set(key, stripAngle(doc.sliceString(url.from, url.to)));
      return false;
    },
  });
  linkReferenceCache.set(tree, refs);
  return refs;
}

const footnoteIdCache = new WeakMap<Text, Set<string>>();

function footnoteIds(doc: Text): Set<string> {
  let ids = footnoteIdCache.get(doc);
  if (!ids) {
    ids = collectFootnoteIds(doc.toString());
    footnoteIdCache.set(doc, ids);
  }
  return ids;
}

/** Tags whose content keeps its meaning when shown inline in Live Preview. */
const INLINE_HTML_TAGS =
  /^(kbd|sub|sup|mark|b|strong|i|em|u|s|del|ins|small|code|q|cite|abbr|var|samp)$/;

/** The `</tag>` sibling that closes an inline `<tag>`, if there is one. */
function closingHtmlTag(node: SyntaxNode, tag: string, doc: Text): SyntaxNode | null {
  let depth = 1;
  for (let n = node.nextSibling; n; n = n.nextSibling) {
    if (n.name !== "HTMLTag") continue;
    const m = /^<(\/?)([a-zA-Z][\w-]*)/.exec(doc.sliceString(n.from, n.to));
    if (!m || m[2].toLowerCase() !== tag) continue;
    depth += m[1] ? -1 : 1;
    if (depth === 0) return n;
  }
  return null;
}

function stripAngle(url: string): string {
  return url.startsWith("<") && url.endsWith(">") ? url.slice(1, -1) : url;
}

interface LinkParts {
  /** End of the opening `[` / `![`. */
  labelFrom: number;
  /** Position of the closing `]`. */
  labelTo: number;
  url: string;
}

/**
 * Splits a Link/Image node using its syntax children, so `<dest with spaces>`,
 * `(url "title")`, `[text][ref]`, `[text][]` and `[text]` all resolve the same.
 */
function linkParts(
  node: SyntaxNode,
  state: EditorState,
  refs: Map<string, string>,
  isImage: boolean
): LinkParts | null {
  const doc = state.doc;
  const labelFrom = node.from + (isImage ? 2 : 1);
  let labelTo = -1;
  let url: string | null = null;
  let refLabel: string | null = null;
  for (let c = node.firstChild; c; c = c.nextSibling) {
    if (c.name === "LinkMark" && labelTo < 0 && doc.sliceString(c.from, c.to) === "]") {
      labelTo = c.from;
    } else if (labelTo >= 0 && c.name === "URL") {
      url = stripAngle(doc.sliceString(c.from, c.to));
    } else if (labelTo >= 0 && c.name === "LinkLabel") {
      refLabel = doc.sliceString(c.from + 1, c.to - 1);
    }
  }
  if (labelTo < labelFrom) return null;
  if (url === null) {
    const key = normalizeRefLabel(refLabel || doc.sliceString(labelFrom, labelTo));
    url = refs.get(key) ?? null;
  }
  if (url === null) return null;
  return { labelFrom, labelTo, url };
}

function decodeEntity(entity: string): string {
  const el = document.createElement("textarea");
  el.innerHTML = entity;
  return el.value;
}

function buildInlineDecorations(view: EditorView): DecorationSet {
  const decorations: Range<Decoration>[] = [];
  const doc = view.state.doc;
  const ctx = view.state.field(livePreviewContextField);
  const refs = collectLinkReferences(view.state);

  for (const { from, to } of view.visibleRanges) {
    const codeRanges: { from: number; to: number }[] = [];
    const trueCodeRanges: { from: number; to: number }[] = [];
    const escapePositions: number[] = [];
    const entityRanges: { from: number; to: number }[] = [];

    syntaxTree(view.state).iterate({
      from,
      to,
      enter(node) {
        const type = node.name;
        const active = isRangeActiveInState(view.state, node.from, node.to);

        // Headings (H1-H6)
        if (type in HEADING_CLASSES) {
          const setext = type.startsWith("Setext");
          const lastLine = doc.lineAt(node.to).number;
          for (let ln = doc.lineAt(node.from).number; ln <= lastLine; ln++) {
            // The === / --- line under a setext heading is syntax, not title.
            if (setext && ln === lastLine) continue;
            decorations.push(
              Decoration.line({ class: HEADING_CLASSES[type] }).range(doc.line(ln).from)
            );
          }
          if (!active) {
            for (const mark of node.node.getChildren("HeaderMark")) {
              const line = doc.lineAt(mark.from);
              const before = line.text.slice(0, mark.from - line.from);
              const after = line.text.slice(mark.to - line.from);
              let hideFrom = mark.from;
              let hideTo = mark.to;
              if (setext || mark.from > node.from) {
                // Setext underline or the closing ## of "## Title ##"
                hideFrom -= before.length - before.trimEnd().length;
                if (setext) hideFrom = mark.from;
              } else {
                hideTo += after.length - after.trimStart().length;
                if (before.trim() === "") hideFrom = line.from;
              }
              if (hideTo > hideFrom) {
                decorations.push(Decoration.replace({}).range(hideFrom, hideTo));
              }
            }
          }
          return;
        }

        // Horizontal Rule
        if (type === "HorizontalRule" && !active) {
          decorations.push(
            Decoration.replace({ widget: new HorizontalRuleWidget() }).range(node.from, node.to)
          );
          return;
        }

        // Blockquotes & GitHub/Obsidian Callouts (> [!NOTE], [!TIP], [!IMPORTANT], [!WARNING], [!CAUTION])
        if (type === "Blockquote") {
          // Nested quotes (> >) are covered by the outermost one.
          if (node.node.parent?.name === "Blockquote") return;
          const startLine = doc.lineAt(node.from).number;
          const endLine = doc.lineAt(node.to).number;
          const firstLineObj = doc.line(startLine);
          const calloutMatch = /^\s*>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/i.exec(
            firstLineObj.text
          );
          const calloutKind = calloutMatch ? calloutMatch[1].toLowerCase() : null;

          for (let ln = startLine; ln <= endLine; ln++) {
            const line = doc.line(ln);
            const lineClasses = calloutKind
              ? ["cm-md-blockquote", "cm-md-callout", `cm-md-callout-${calloutKind}`]
              : ["cm-md-blockquote"];
            if (calloutKind && ln === startLine) lineClasses.push("cm-md-callout-start");
            if (calloutKind && ln === endLine) lineClasses.push("cm-md-callout-end");
            decorations.push(Decoration.line({ class: lineClasses.join(" ") }).range(line.from));

            if (!isRangeActiveInState(view.state, line.from, line.to)) {
              const match = line.text.match(/^(\s*(?:>\s?)+)/);
              if (match) {
                decorations.push(
                  Decoration.replace({}).range(line.from, line.from + match[1].length)
                );
              }
              if (calloutKind && ln === startLine && match) {
                const rest = line.text.slice(match[1].length);
                const tagMatch = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]/i.exec(rest);
                if (tagMatch) {
                  const tagStart = line.from + match[1].length;
                  decorations.push(
                    Decoration.replace({ widget: new CalloutBadgeWidget(calloutKind) }).range(
                      tagStart,
                      tagStart + tagMatch[0].length
                    )
                  );
                }
              }
            }
          }
          return;
        }

        // A quote that starts inside a list item (`- > text`)
        if (type === "QuoteMark") {
          const line = doc.lineAt(node.from);
          const before = line.text.slice(0, node.from - line.from);
          if (!/^[\s>]*$/.test(before) && !isRangeActiveInState(view.state, line.from, line.to)) {
            const space = doc.sliceString(node.to, node.to + 1) === " " ? 1 : 0;
            decorations.push(Decoration.replace({}).range(node.from, node.to + space));
          }
          return;
        }

        // Unordered list bullet markers (-, *, +) -> clean `•` (skip task lists `- [ ]`)
        if (type === "ListMark") {
          const line = doc.lineAt(node.from);
          const markText = doc.sliceString(node.from, node.to);
          if (
            (markText === "-" || markText === "*" || markText === "+") &&
            !isRangeActiveInState(view.state, line.from, line.to)
          ) {
            const afterMark = line.text.slice(node.to - line.from);
            if (!/^\s+\[[ xX]\]/.test(afterMark)) {
              decorations.push(
                Decoration.replace({ widget: new BulletWidget() }).range(node.from, node.to)
              );
            }
          }
          return;
        }

        // 4-space indented code blocks
        if (type === "CodeBlock") {
          codeRanges.push({ from: node.from, to: node.to });
          trueCodeRanges.push({ from: node.from, to: node.to });
          const startLine = doc.lineAt(node.from).number;
          const endLine = doc.lineAt(node.to).number;
          for (let ln = startLine; ln <= endLine; ln++) {
            const line = doc.line(ln);
            const parts = ["cm-md-codeblock"];
            if (ln === startLine) parts.push("cm-md-codeblock-start");
            if (ln === endLine) parts.push("cm-md-codeblock-end");
            decorations.push(Decoration.line({ class: parts.join(" ") }).range(line.from));
            if (!isRangeActiveInState(view.state, line.from, line.to)) {
              const indent = line.text.match(/^(?: {4}|\t)/);
              if (indent) {
                decorations.push(
                  Decoration.replace({}).range(line.from, line.from + indent[0].length)
                );
              }
            }
          }
          return;
        }

        // Fenced code blocks — hide ```lang / ``` fence markers when cursor is outside the block
        if (type === "FencedCode") {
          codeRanges.push({ from: node.from, to: node.to });
          trueCodeRanges.push({ from: node.from, to: node.to });
          const startLine = doc.lineAt(node.from).number;
          const endLine = doc.lineAt(node.to).number;
          const blockActive = isRangeActiveInState(view.state, node.from, node.to);
          for (let ln = startLine; ln <= endLine; ln++) {
            const line = doc.line(ln);
            const parts = ["cm-md-codeblock"];
            if (ln === startLine) parts.push("cm-md-codeblock-start");
            if (ln === endLine) parts.push("cm-md-codeblock-end");

            if (!blockActive && ln === startLine) {
              // From the node, not the line: the fence may follow `> ` or `- `.
              // The info string is any text: c++, c#, js title="a.js" {1,3}.
              const openMatch = /^(?:`{3,}|~{3,})\s*([^\s{,]*)/.exec(
                doc.sliceString(node.from, line.to)
              );
              if (openMatch) {
                const lang = openMatch[1];
                parts.push("cm-md-codeblock-fence-hidden");
                decorations.push(
                  Decoration.replace(
                    lang ? { widget: new CodeLangWidget(lang) } : {}
                  ).range(node.from, line.to)
                );
              }
            } else if (!blockActive && ln === endLine && endLine > startLine) {
              if (/^[\s>]*(?:`{3,}|~{3,})\s*$/.test(line.text)) {
                parts.push("cm-md-codeblock-fence-hidden");
                decorations.push(Decoration.replace({}).range(line.from, line.to));
              }
            }

            decorations.push(Decoration.line({ class: parts.join(" ") }).range(line.from));
          }
          return;
        }

        // Images (![alt](url))
        if (type === "Image") codeRanges.push({ from: node.from, to: node.to });
        if (type === "Link") {
          // Math in the label renders (as in Split); the destination never does.
          const parts = linkParts(node.node, view.state, refs, false);
          codeRanges.push(parts ? { from: parts.labelTo, to: node.to } : { from: node.from, to: node.to });
        }

        // `[label]: url` definitions are invisible in Split: hide them too (except footnote definitions `[^id]: ...`).
        if (type === "LinkReference") {
          const rawRef = doc.sliceString(node.from, node.to);
          if (!active && !rawRef.includes("\n") && !/^ {0,3}\[\^[^\s\]]+\]:/.test(rawRef)) {
            decorations.push(Decoration.replace({}).range(node.from, node.to));
          }
          return false;
        }

        // A plugin may not replace across a line break (CodeMirror throws), so
        // images and links that wrap onto a second line stay as source text.
        if (type === "Image" && !active) {
          const raw = doc.sliceString(node.from, node.to);
          // Spans a line break: decorated by multilineInlineField instead.
          if (raw.includes("\n")) return false;
          const parts = linkParts(node.node, view.state, refs, true);
          if (parts) {
            const resolved = resolveImageSrc(parts.url, ctx.docPath);
            const alt = doc.sliceString(parts.labelFrom, parts.labelTo);
            const parent = node.node.parent;
            const outer = parent?.name === "Link" ? linkParts(parent, view.state, refs, false) : null;
            decorations.push(
              Decoration.replace({
                widget: new InlineImageWidget(resolved, alt, node.from, outer?.url ?? null),
              }).range(node.from, node.to)
            );
            return false;
          }
        }

        // Links ([label](url)) — hide syntax when inactive, allow Ctrl/Cmd+Click
        if (type === "Link" && !active) {
          const parts = linkParts(node.node, view.state, refs, false);
          if (parts) {
            const openRange = doc.sliceString(node.from, parts.labelFrom);
            const closeRange = doc.sliceString(parts.labelTo, node.to);
            // Only the hidden syntax must stay on one line (a wrapped label is fine);
            // otherwise multilineInlineField decorates it.
            if (!openRange.includes("\n") && !closeRange.includes("\n")) {
              decorations.push(Decoration.replace({}).range(node.from, parts.labelFrom));
              if (parts.labelTo > parts.labelFrom) {
                decorations.push(
                  Decoration.mark({
                    class: "cm-md-link",
                    attributes: {
                      "data-href": parts.url,
                      title: `${parts.url} (${editorStrings.linkHint})`,
                    },
                  }).range(parts.labelFrom, parts.labelTo)
                );
              }
              decorations.push(Decoration.replace({}).range(parts.labelTo, node.to));
            }
          }
          // Descend: the label may hold an image, emphasis or code.
          return;
        }

        // Bare URLs (GFM autolink extension): clickable like in Split.
        if (type === "URL" && !active) {
          const parent = node.node.parent?.name;
          if (parent !== "Link" && parent !== "Image" && parent !== "Autolink" && parent !== "LinkReference") {
            const text = doc.sliceString(node.from, node.to);
            const href = /^[a-z][a-z0-9+.-]*:/i.test(text)
              ? text
              : text.includes("@")
                ? `mailto:${text}`
                : `http://${text}`;
            decorations.push(
              Decoration.mark({
                class: "cm-md-link",
                attributes: { "data-href": href, title: `${href} (${editorStrings.linkHint})` },
              }).range(node.from, node.to)
            );
          }
          return false;
        }

        // Raw HTML inside headings, list items and quotes (a top-level paragraph
        // becomes a block widget instead): apply simple tags, hide the markup.
        if (type === "HTMLTag" && !active) {
          const raw = doc.sliceString(node.from, node.to);
          if (raw.includes("\n")) return false;
          const tag = /^<([a-zA-Z][\w-]*)/.exec(raw)?.[1].toLowerCase();
          if (tag === "br" || tag === "img") {
            decorations.push(
              Decoration.replace({ widget: new InlineHtmlWidget(raw, ctx.docPath) }).range(
                node.from,
                node.to
              )
            );
            return false;
          }
          const href = tag === "a" ? /\shref\s*=\s*["']([^"']+)["']/i.exec(raw)?.[1] : undefined;
          if (tag && (href || INLINE_HTML_TAGS.test(tag))) {
            const close = closingHtmlTag(node.node, tag, doc);
            if (close && close.from > node.to) {
              const mark = href
                ? { class: "cm-md-link", attributes: { "data-href": href, title: `${href} (${editorStrings.linkHint})` } }
                : { tagName: tag };
              decorations.push(Decoration.mark(mark).range(node.to, close.from));
            }
          }
          decorations.push(Decoration.replace({}).range(node.from, node.to));
          return false;
        }

        // One-line HTML blocks nested in a list or quote (`- <img src="...">`);
        // top-level ones are block widgets.
        if (
          (type === "HTMLBlock" || type === "CommentBlock") &&
          !active &&
          node.node.parent?.name !== "Document" &&
          !doc.sliceString(node.from, node.to).includes("\n")
        ) {
          const raw = doc.sliceString(node.from, node.to);
          decorations.push(
            Decoration.replace({ widget: new InlineHtmlWidget(raw, ctx.docPath) }).range(
              node.from,
              node.to
            )
          );
          return false;
        }

        // <!-- comments --> are invisible in Split
        if (type === "Comment" && !active) {
          if (!doc.sliceString(node.from, node.to).includes("\n")) {
            decorations.push(Decoration.replace({}).range(node.from, node.to));
          }
          return false;
        }

        // Character references (&copy; &#35;), applied after math like escapes
        if (type === "Entity" && !active) {
          entityRanges.push({ from: node.from, to: node.to });
          return false;
        }

        // Backslash at the end of a line: a hard line break
        if (type === "HardBreak" && !active && doc.sliceString(node.from, node.from + 1) === "\\") {
          decorations.push(Decoration.replace({}).range(node.from, node.from + 1));
          return false;
        }

        // Autolinks (<https://...>, <name@example.com>)
        if (type === "Autolink" && !active) {
          const url = node.node.getChild("URL");
          if (url && node.to - node.from >= 3) {
            const text = doc.sliceString(url.from, url.to);
            const href = /^[a-z][a-z0-9+.-]*:/i.test(text) || !text.includes("@") ? text : `mailto:${text}`;
            decorations.push(Decoration.replace({}).range(node.from, url.from));
            decorations.push(
              Decoration.mark({
                class: "cm-md-link",
                attributes: { "data-href": href, title: `${href} (${editorStrings.linkHint})` },
              }).range(url.from, url.to)
            );
            decorations.push(Decoration.replace({}).range(url.to, node.to));
          }
          return false;
        }

        // Task list checkboxes
        if (type === "TaskMarker") {
          const text = doc.sliceString(node.from, node.to);
          const checked = text.toLowerCase() === "[x]";
          if (!active) {
            decorations.push(
              Decoration.replace({
                widget: new CheckboxWidget(checked, node.from),
              }).range(node.from, node.to)
            );
          }
          if (checked) {
            const line = doc.lineAt(node.from);
            if (node.to + 1 < line.to) {
              decorations.push(
                Decoration.mark({ class: "cm-md-task-done" }).range(node.to + 1, line.to)
              );
            }
          }
          return;
        }

        // Bold (**text** or __text__)
        if (type === "StrongEmphasis") {
          decorations.push(Decoration.mark({ class: "cm-md-strong" }).range(node.from, node.to));
          if (!active && node.to - node.from >= 4) {
            decorations.push(Decoration.replace({}).range(node.from, node.from + 2));
            decorations.push(Decoration.replace({}).range(node.to - 2, node.to));
          }
          return;
        }

        // Italic (*text* or _text_)
        if (type === "Emphasis") {
          decorations.push(Decoration.mark({ class: "cm-md-em" }).range(node.from, node.to));
          if (!active && node.to - node.from >= 2) {
            decorations.push(Decoration.replace({}).range(node.from, node.from + 1));
            decorations.push(Decoration.replace({}).range(node.to - 1, node.to));
          }
          return;
        }

        // Strikethrough (~text~ or ~~text~~)
        if (type === "Strikethrough") {
          decorations.push(Decoration.mark({ class: "cm-md-strike" }).range(node.from, node.to));
          if (!active) {
            const raw = doc.sliceString(node.from, node.to);
            const delimLen = raw.startsWith("~~") && raw.endsWith("~~") ? 2 : 1;
            if (node.to - node.from > delimLen * 2) {
              decorations.push(Decoration.replace({}).range(node.from, node.from + delimLen));
              decorations.push(Decoration.replace({}).range(node.to - delimLen, node.to));
            }
          }
          return;
        }

        // Backslash escapes (\$ \* \# etc.) — hide the leading `\` on inactive lines
        // (applied after inline math so escapes inside $\$5 + \$10$ don't overlap).
        if (type === "Escape" && !active && node.to - node.from === 2) {
          escapePositions.push(node.from);
          return;
        }

        // Inline code (`code` or ``code``)
        if (type === "InlineCode") {
          codeRanges.push({ from: node.from, to: node.to });
          trueCodeRanges.push({ from: node.from, to: node.to });
          if (!active) {
            const raw = doc.sliceString(node.from, node.to);
            const tickMatch = raw.match(/^(`+)/);
            const delimLen = tickMatch ? tickMatch[1].length : 1;
            if (node.to - node.from > delimLen * 2 && raw.endsWith("`".repeat(delimLen))) {
              decorations.push(Decoration.replace({}).range(node.from, node.from + delimLen));
              decorations.push(
                Decoration.mark({ class: "cm-md-inline-code" }).range(
                  node.from + delimLen,
                  node.to - delimLen
                )
              );
              decorations.push(Decoration.replace({}).range(node.to - delimLen, node.to));
              return;
            }
          }
          decorations.push(
            Decoration.mark({ class: "cm-md-inline-code" }).range(node.from, node.to)
          );
          return;
        }
      },
    });

    // Inline KaTeX ($...$, $$...$$, \(...\), \[...\]) & Footnotes ([^id]) on visible inactive lines
    const mathRanges: { from: number; to: number }[] = [];
    const startLine = doc.lineAt(from).number;
    const endLine = doc.lineAt(to).number;
    for (let ln = startLine; ln <= endLine; ln++) {
      const line = doc.line(ln);
      if (isRangeActiveInState(view.state, line.from, line.to)) continue;

      // Footnote definitions (`[^1]: ...`) and inline refs (`[^1]`)
      if (line.text.includes("[^")) {
        const defMatch = /^ {0,3}(\[\^([^\s\]]+)\]:)/.exec(line.text);
        if (defMatch) {
          const dFrom = line.from + line.text.indexOf(defMatch[1]);
          const dTo = dFrom + defMatch[1].length;
          if (!overlappingRange(dFrom, dTo, trueCodeRanges)) {
            decorations.push(Decoration.line({ class: "cm-md-footnote-def" }).range(line.from));
            decorations.push(
              Decoration.replace({ widget: new FootnoteWidget(defMatch[2], true) }).range(
                dFrom,
                dTo
              )
            );
          }
        }
        const fnRefRegex = /\[\^([^\s\]]+)\](?!:)/g;
        let fnMatch: RegExpExecArray | null;
        while ((fnMatch = fnRefRegex.exec(line.text)) !== null) {
          const fFrom = line.from + fnMatch.index;
          const fTo = fFrom + fnMatch[0].length;
          if (overlappingRange(fFrom, fTo, trueCodeRanges)) continue;
          if (!footnoteIds(doc).has(fnMatch[1])) continue;
          decorations.push(
            Decoration.replace({ widget: new FootnoteWidget(fnMatch[1], false) }).range(fFrom, fTo)
          );
        }
      }

      const hasMathChars =
        line.text.includes("$") || line.text.includes("\\(") || line.text.includes("\\[");
      if (!hasMathChars) continue;
      if (isDisplayMathLine(line.text)) continue;

      // $$...$$ and \[...\] inside a paragraph render as display math (like Split View);
      // $...$ and \(...\) render inline. Honors escaped \$ inside expressions.
      const regex =
        /(?<!\\)\$\$((?:\\\$|(?!\$\$)[^\n])+?)(?<!\\)\$\$|\\\[((?:(?!\\\])[^\n])+?)\\\](?![([])|\\\(((?:(?!\\\))[^\n])+?)\\\)|(?<!\\)\$(?!\s)((?:\\\$|[^$\n])+?)(?<!\\)\$(?!\d)/g;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(line.text)) !== null) {
        const mFrom = line.from + match.index;
        const mTo = mFrom + match[0].length;
        if (overlappingRange(mFrom, mTo, codeRanges)) continue;
        const display = match[1] !== undefined || match[2] !== undefined;
        const expression = match[1] ?? match[2] ?? match[3] ?? match[4] ?? "";
        const isDollarInline = match[4] !== undefined;
        if (!expression.trim() || (isDollarInline && /\s$/.test(expression))) continue;
        mathRanges.push({ from: mFrom, to: mTo });
        decorations.push(
          Decoration.replace({ widget: new InlineMathWidget(expression, display) }).range(
            mFrom,
            mTo
          )
        );
      }
    }

    for (const range of entityRanges) {
      if (
        overlappingRange(range.from, range.to, codeRanges) ||
        overlappingRange(range.from, range.to, mathRanges)
      ) {
        continue;
      }
      const decoded = decodeEntity(doc.sliceString(range.from, range.to));
      decorations.push(
        Decoration.replace({ widget: new TextWidget(decoded) }).range(range.from, range.to)
      );
    }

    // Hide leading `\` on Markdown escapes outside code/math spans (e.g. `\$10` -> `$10`)
    for (const pos of escapePositions) {
      if (
        overlappingRange(pos, pos + 2, codeRanges) ||
        overlappingRange(pos, pos + 2, mathRanges)
      ) {
        continue;
      }
      decorations.push(Decoration.replace({}).range(pos, pos + 1));
    }
  }

  return Decoration.set(decorations, true);
}

interface ParsedBlock {
  kind: "table" | "mermaid" | "math" | "html" | "frontmatter";
  from: number;
  to: number;
  content: string;
  quoted?: boolean;
}

function stripQuotePrefix(line: string): string {
  return line.replace(/^[ \t]*(?:>[ \t]?)*/, "");
}

function parseRichBlocks(state: EditorState): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];
  const codeRanges: { from: number; to: number }[] = [];
  const doc = state.doc;

  syntaxTree(state).iterate({
    enter(node) {
      if (node.name === "Table") {
        let isQuoted = false;
        let ancestor = node.node.parent;
        while (ancestor) {
          if (ancestor.name === "Blockquote") {
            isQuoted = true;
            break;
          }
          ancestor = ancestor.parent;
        }

        if (isQuoted) {
          // Include the leading `> ` on the first line so no orphan marker remains,
          // and strip blockquote prefixes from every line so `marked` parses a clean table.
          const lineStart = doc.lineAt(node.from).from;
          const rawWithQuote = doc.sliceString(lineStart, node.to);
          const cleaned = rawWithQuote
            .split(/\r?\n/)
            .map((ln) => ln.replace(/^\s*(?:>\s?)+/, ""))
            .join("\n");
          blocks.push({
            kind: "table",
            from: lineStart,
            to: node.to,
            content: cleaned,
            quoted: true,
          });
        } else {
          blocks.push({
            kind: "table",
            from: node.from,
            to: node.to,
            content: doc.sliceString(node.from, node.to),
          });
        }
        return false;
      }

      if (node.name === "CodeBlock") {
        codeRanges.push({ from: node.from, to: node.to });
        return false;
      }



      if (node.name === "FencedCode") {
        codeRanges.push({ from: node.from, to: node.to });
        const firstLine = doc.lineAt(node.from);
        const fenceMatch = /^(`{3,}|~{3,})\s*([a-zA-Z0-9_-]+)\s*$/.exec(
          doc.sliceString(node.from, firstLine.to)
        );
        // Only indentation or quote marks may precede it: a block widget covers
        // whole lines and would swallow a list marker.
        const prefix = doc.sliceString(firstLine.from, node.from);
        if (fenceMatch && /^[\s>]*$/.test(prefix)) {
          const fenceChar = fenceMatch[1][0];
          const lang = fenceMatch[2].toLowerCase();
          if (
            lang === "mermaid" ||
            lang === "math" ||
            lang === "latex" ||
            lang === "tex" ||
            lang === "katex"
          ) {
            const raw = doc.sliceString(node.from, node.to);
            const lines = raw.split("\n").map(prefix.includes(">") ? stripQuotePrefix : (l) => l);
            const lastLine = lines[lines.length - 1].trim();
            const hasClosingFence =
              lines.length > 1 && lastLine.startsWith(fenceChar.repeat(3));
            const inner = lines.slice(1, hasClosingFence ? -1 : undefined).join("\n");
            if (inner.trim()) {
              blocks.push({
                kind: lang === "mermaid" ? "mermaid" : "math",
                from: firstLine.from,
                to: node.to,
                content: inner,
              });
            }
          }
        }
        return false;
      }
    },
  });

  // Raw HTML, top-level only (list/quote markers are never swallowed): a
  // paragraph with inline tags, or an HTML block up to its closing tag (so
  // <details> ... </details> with Markdown between stays one element as in Split).
  const htmlRanges: { from: number; to: number }[] = [];
  const VOID_TAGS = new Set(["br", "hr", "img", "input", "meta", "link", "source", "wbr", "col", "area", "base", "embed", "param", "track"]);
  for (let n = syntaxTree(state).topNode.firstChild; n; n = n.nextSibling) {
    const multilineComment =
      n.name === "Paragraph" &&
      n.getChildren("Comment").some((c) => doc.sliceString(c.from, c.to).includes("\n"));
    if ((n.name === "Paragraph" && n.getChild("HTMLTag")) || multilineComment) {
      htmlRanges.push({ from: n.from, to: n.to });
      continue;
    }
    if (n.name === "CommentBlock") {
      htmlRanges.push({ from: n.from, to: n.to });
      continue;
    }
    if (n.name !== "HTMLBlock") continue;
    let end = n;
    const text = doc.sliceString(n.from, n.to);
    const open = /^\s*<([a-zA-Z][\w-]*)/.exec(text);
    if (open && !VOID_TAGS.has(open[1].toLowerCase())) {
      const close = new RegExp(`</${open[1]}\\s*>`, "i");
      if (!close.test(text)) {
        for (let k = n.nextSibling; k; k = k.nextSibling) {
          if (k.name === "HTMLBlock" && close.test(doc.sliceString(k.from, k.to))) {
            end = k;
            break;
          }
        }
      }
    }
    htmlRanges.push({ from: n.from, to: end.to });
    n = end;
  }
  if (htmlRanges.length > 0) {
    // Blocks inside an HTML element are part of its rendering.
    const outside = blocks.filter((b) => !overlappingRange(b.from, b.to, htmlRanges));
    blocks.length = 0;
    blocks.push(...outside);
    for (const r of htmlRanges) {
      blocks.push({ kind: "html", from: r.from, to: r.to, content: doc.sliceString(r.from, r.to) });
    }
    codeRanges.push(...htmlRanges);
  }

  // YAML Frontmatter (`---\nkey: value\n---`) at start of document
  const fullText = doc.toString();
  const fmMatch = /^---[ \t]*\r?\n([\s\S]+?)\r?\n---[ \t]*(?=\r?\n|$)/.exec(fullText);
  if (fmMatch) {
    const fmLines = fmMatch[1].split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (fmLines.some((l) => /^[a-zA-Z0-9_.-]+\s*:/.test(l))) {
      const fmRange = { from: 0, to: fmMatch[0].length };
      const outside = blocks.filter((b) => !overlappingRange(b.from, b.to, [fmRange]));
      blocks.length = 0;
      blocks.push(...outside, {
        kind: "frontmatter",
        from: 0,
        to: fmRange.to,
        content: fmMatch[0],
      });
      codeRanges.push(fmRange);
    }
  }

  // Block KaTeX ($$ ... $$ and \[ ... \]) excluding fenced code blocks
  if (fullText.includes("$$")) {
    // The fences may be indented (list item) or quoted (`> $$`).
    const blockMathRegex = /^[ \t>]*\$\$[ \t]*\r?\n([\s\S]+?)\r?\n[ \t>]*\$\$[ \t]*$/gm;
    let match: RegExpExecArray | null;
    while ((match = blockMathRegex.exec(fullText)) !== null) {
      const mFrom = match.index;
      const mTo = mFrom + match[0].length;
      const code = overlappingRange(mFrom, mTo, codeRanges);
      if (code) {
        // A $$ inside a code block must not pair with a real fence after it:
        // resume the scan after the code block (or the false opener).
        blockMathRegex.lastIndex = code.from <= mFrom ? code.to : mFrom + 2;
        continue;
      }
      blocks.push({
        kind: "math",
        from: mFrom,
        to: mTo,
        content: match[1].split("\n").map(stripQuotePrefix).join("\n"),
      });
    }

    // Single-line display math: $$E=mc^2$$ on its own line
    const singleLineMathRegex = /^[ \t]*\$\$(?![ \t]*$)((?:(?!\$\$)[^\n])+)\$\$[ \t]*$/gm;
    while ((match = singleLineMathRegex.exec(fullText)) !== null) {
      if (!match[1].trim()) continue;
      const mFrom = match.index;
      const mTo = mFrom + match[0].length;
      if (isInsideRanges(mFrom, codeRanges)) continue;
      if (blocks.some((b) => b.kind === "math" && mFrom < b.to && mTo > b.from)) continue;
      blocks.push({
        kind: "math",
        from: mFrom,
        to: mTo,
        content: match[1],
      });
    }
  }

  if (fullText.includes("\\[")) {
    const bracketBlockRegex = /^ {0,3}\\\[[ \t]*\r?\n([\s\S]+?)\r?\n {0,3}\\\][ \t]*$/gm;
    let match: RegExpExecArray | null;
    while ((match = bracketBlockRegex.exec(fullText)) !== null) {
      const mFrom = match.index;
      const mTo = mFrom + match[0].length;
      const code = overlappingRange(mFrom, mTo, codeRanges);
      if (code) {
        bracketBlockRegex.lastIndex = code.from <= mFrom ? code.to : mFrom + 2;
        continue;
      }
      if (blocks.some((b) => b.kind === "math" && mFrom < b.to && mTo > b.from)) continue;
      blocks.push({
        kind: "math",
        from: mFrom,
        to: mTo,
        content: match[1],
      });
    }

    const singleBracketRegex = /^[ \t]*\\\[((?:(?!\\\])[^\n])+)\\\][ \t]*$/gm;
    while ((match = singleBracketRegex.exec(fullText)) !== null) {
      if (!match[1].trim()) continue;
      const mFrom = match.index;
      const mTo = mFrom + match[0].length;
      if (isInsideRanges(mFrom, codeRanges)) continue;
      if (blocks.some((b) => b.kind === "math" && mFrom < b.to && mTo > b.from)) continue;
      blocks.push({
        kind: "math",
        from: mFrom,
        to: mTo,
        content: match[1],
      });
    }
  }

  return blocks;
}

function buildBlockDecorationsFromCache(
  state: EditorState,
  blocks: ParsedBlock[],
  ctx: LivePreviewContext
): DecorationSet {
  const decorations: Range<Decoration>[] = [];
  for (const block of blocks) {
    if (isRangeActiveInState(state, block.from, block.to)) continue;
    if (block.kind === "table") {
      decorations.push(
        Decoration.replace({
          widget: new BlockTableWidget(
            block.content,
            block.from,
            ctx.docPath,
            ctx.theme,
            Boolean(block.quoted)
          ),
          block: true,
        }).range(block.from, block.to)
      );
    } else if (block.kind === "html" || block.kind === "frontmatter") {
      decorations.push(
        Decoration.replace({
          widget: new BlockTableWidget(block.content, block.from, ctx.docPath, ctx.theme, false, true),
          block: true,
        }).range(block.from, block.to)
      );
    } else if (block.kind === "mermaid") {
      decorations.push(
        Decoration.replace({
          widget: new BlockMermaidWidget(block.content, block.from, ctx.theme),
          block: true,
        }).range(block.from, block.to)
      );
    } else if (block.kind === "math") {
      decorations.push(
        Decoration.replace({
          widget: new BlockMathWidget(block.content, block.from),
          block: true,
        }).range(block.from, block.to)
      );
    }
  }
  return Decoration.set(decorations, true);
}

interface BlockFieldState {
  blocks: ParsedBlock[];
  activeMask: string;
  decorations: DecorationSet;
}

function computeActiveMask(state: EditorState, blocks: ParsedBlock[]): string {
  let mask = "";
  for (let i = 0; i < blocks.length; i++) {
    mask += isRangeActiveInState(state, blocks[i].from, blocks[i].to) ? "1" : "0";
  }
  return mask;
}

const blockLivePreviewField = StateField.define<BlockFieldState>({
  create(state) {
    const blocks = parseRichBlocks(state);
    const ctx = state.field(livePreviewContextField);
    return {
      blocks,
      activeMask: computeActiveMask(state, blocks),
      decorations: buildBlockDecorationsFromCache(state, blocks, ctx),
    };
  },
  update(prev, tr) {
    const contextChanged = tr.effects.some((e) => e.is(setLivePreviewContext));
    const ctx = tr.state.field(livePreviewContextField);

    if (tr.docChanged || syntaxTree(tr.startState) !== syntaxTree(tr.state)) {
      const blocks = parseRichBlocks(tr.state);
      return {
        blocks,
        activeMask: computeActiveMask(tr.state, blocks),
        decorations: buildBlockDecorationsFromCache(tr.state, blocks, ctx),
      };
    }

    if (contextChanged) {
      return {
        blocks: prev.blocks,
        activeMask: prev.activeMask,
        decorations: buildBlockDecorationsFromCache(tr.state, prev.blocks, ctx),
      };
    }

    if (tr.selection) {
      const nextMask = computeActiveMask(tr.state, prev.blocks);
      if (nextMask !== prev.activeMask) {
        return {
          blocks: prev.blocks,
          activeMask: nextMask,
          decorations: buildBlockDecorationsFromCache(tr.state, prev.blocks, ctx),
        };
      }
    }

    return prev;
  },
  provide: (field) => EditorView.decorations.from(field, (s) => s.decorations),
});

const inlineLivePreviewPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = buildInlineDecorations(view);
    }

    update(update: ViewUpdate) {
      const contextChanged = update.transactions.some((tr) =>
        tr.effects.some((e) => e.is(setLivePreviewContext))
      );
      const treeChanged = syntaxTree(update.startState) !== syntaxTree(update.state);
      if (
        update.docChanged ||
        update.selectionSet ||
        update.viewportChanged ||
        contextChanged ||
        treeChanged
      ) {
        this.decorations = buildInlineDecorations(update.view);
      }
    }
  },
  {
    decorations: (v) => v.decorations,
  }
);

/** Follows a link: web and mail in the browser, #anchors here, files via the app. */
function followLink(view: EditorView, href: string): void {
  if (/^(https?:|mailto:)/i.test(href)) {
    openExternalUrl(href).catch(() => {});
    return;
  }
  if (!href.startsWith("#")) {
    for (const open of view.state.facet(livePreviewOpenLink)) open(href);
    return;
  }

  // The nth rendered heading is the nth heading node of the document.
  const { state } = view;
  const html = renderMarkdownToHtml(state.doc.toString(), null);
  const ids = [...html.matchAll(/<h[1-6] id="([^"]*)"/g)].map((m) => m[1]);
  const id = matchAnchorId(href, ids);
  if (id === null) return;
  const headings: number[] = [];
  (ensureSyntaxTree(state, state.doc.length, 1000) ?? syntaxTree(state)).iterate({
    enter(node) {
      if (node.name in HEADING_CLASSES) headings.push(node.from);
    },
  });
  const pos = headings[ids.indexOf(id)];
  if (pos === undefined) return;
  view.dispatch({
    selection: { anchor: pos },
    effects: EditorView.scrollIntoView(pos, { y: "start", yMargin: 24 }),
  });
  view.focus();
}

// mousedown, not click: CodeMirror moves the cursor on mousedown, which turns
// the link back into source text before a click event could find it.
const livePreviewLinkClickHandler = EditorView.domEventHandlers({
  mousedown(event, view) {
    if (event.button !== 0) return false;
    if (!(event.ctrlKey || event.metaKey)) return false;
    const target = event.target as HTMLElement | null;
    const linkEl = target?.closest(".cm-md-link") as HTMLElement | null;
    const href = linkEl?.getAttribute("data-href");
    if (!href) return false;
    event.preventDefault();
    followLink(view, href);
    return true;
  },
});

interface MultilineInline {
  kind: "image" | "link";
  from: number;
  to: number;
  parts: LinkParts;
}

/**
 * Links and images whose hidden syntax crosses a line break (a title on the
 * next line, an alt text that wraps). A view plugin may not replace line
 * breaks, a state field may, so these live here.
 */
function collectMultilineInline(state: EditorState): MultilineInline[] {
  const items: MultilineInline[] = [];
  const doc = state.doc;
  const refs = collectLinkReferences(state);
  syntaxTree(state).iterate({
    enter(node) {
      if (node.name === "FencedCode" || node.name === "CodeBlock" || node.name === "InlineCode") {
        return false;
      }
      if (node.name !== "Image" && node.name !== "Link") return;
      const isImage = node.name === "Image";
      const parts = linkParts(node.node, state, refs, isImage);
      if (!parts) return;
      const multiline = isImage
        ? doc.sliceString(node.from, node.to).includes("\n")
        : doc.sliceString(node.from, parts.labelFrom).includes("\n") ||
          doc.sliceString(parts.labelTo, node.to).includes("\n");
      if (multiline) {
        items.push({ kind: isImage ? "image" : "link", from: node.from, to: node.to, parts });
        if (isImage) return false;
      }
    },
  });
  return items;
}

function buildMultilineDecorations(
  state: EditorState,
  items: MultilineInline[],
  ctx: LivePreviewContext
): DecorationSet {
  const decorations: Range<Decoration>[] = [];
  const doc = state.doc;
  for (const item of items) {
    if (isRangeActiveInState(state, item.from, item.to)) continue;
    const { labelFrom, labelTo, url } = item.parts;
    if (item.kind === "image") {
      const alt = doc.sliceString(labelFrom, labelTo).replace(/\s+/g, " ");
      decorations.push(
        Decoration.replace({
          widget: new InlineImageWidget(resolveImageSrc(url, ctx.docPath), alt, item.from),
        }).range(item.from, item.to)
      );
    } else {
      decorations.push(Decoration.replace({}).range(item.from, labelFrom));
      if (labelTo > labelFrom) {
        decorations.push(
          Decoration.mark({
            class: "cm-md-link",
            attributes: { "data-href": url, title: `${url} (${editorStrings.linkHint})` },
          }).range(labelFrom, labelTo)
        );
      }
      decorations.push(Decoration.replace({}).range(labelTo, item.to));
    }
  }
  return Decoration.set(decorations, true);
}

interface MultilineFieldState {
  items: MultilineInline[];
  activeMask: string;
  decorations: DecorationSet;
}

function multilineMask(state: EditorState, items: MultilineInline[]): string {
  return items.map((i) => (isRangeActiveInState(state, i.from, i.to) ? "1" : "0")).join("");
}

const multilineInlineField = StateField.define<MultilineFieldState>({
  create(state) {
    const items = collectMultilineInline(state);
    const ctx = state.field(livePreviewContextField);
    return {
      items,
      activeMask: multilineMask(state, items),
      decorations: buildMultilineDecorations(state, items, ctx),
    };
  },
  update(prev, tr) {
    const ctx = tr.state.field(livePreviewContextField);
    const contextChanged = tr.effects.some((e) => e.is(setLivePreviewContext));
    if (tr.docChanged || syntaxTree(tr.startState) !== syntaxTree(tr.state)) {
      const items = collectMultilineInline(tr.state);
      return {
        items,
        activeMask: multilineMask(tr.state, items),
        decorations: buildMultilineDecorations(tr.state, items, ctx),
      };
    }
    const mask = multilineMask(tr.state, prev.items);
    if (contextChanged || mask !== prev.activeMask) {
      return {
        items: prev.items,
        activeMask: mask,
        decorations: buildMultilineDecorations(tr.state, prev.items, ctx),
      };
    }
    return prev;
  },
  provide: (field) => EditorView.decorations.from(field, (s) => s.decorations),
});

const SingleTildeDelim: DelimiterType = { resolve: "Strikethrough", mark: "StrikethroughMark" };
const PUNCTUATION = /[\p{P}\p{S}]/u;

/**
 * GFM (and Split View's renderer) also strike `~text~`; Lezer's GFM parser
 * only knows `~~text~~`. Same flanking rules, its own delimiter type so `~`
 * never pairs with `~~`.
 */
export const singleTildeStrikethrough: MarkdownConfig = {
  parseInline: [
    {
      name: "SingleTildeStrikethrough",
      parse(cx, next, start) {
        if (next !== 126 || cx.char(start + 1) === 126 || cx.char(start - 1) === 126) return -1;
        const before = cx.slice(start - 1, start);
        const after = cx.slice(start + 1, start + 2);
        const sBefore = /\s|^$/.test(before);
        const sAfter = /\s|^$/.test(after);
        const pBefore = PUNCTUATION.test(before);
        const pAfter = PUNCTUATION.test(after);
        return cx.addDelimiter(
          SingleTildeDelim,
          start,
          start + 1,
          !sAfter && (!pAfter || sBefore || pBefore),
          !sBefore && (!pBefore || sAfter || pAfter)
        );
      },
      after: "Strikethrough",
    },
  ],
};

export const livePreviewExtension: Extension = [
  livePreviewContextField,
  inlineLivePreviewPlugin,
  blockLivePreviewField,
  multilineInlineField,
  livePreviewLinkClickHandler,
];
