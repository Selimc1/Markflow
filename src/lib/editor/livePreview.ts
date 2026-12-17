import { syntaxTree } from "@codemirror/language";
import {
  StateEffect,
  StateField,
  type EditorState,
  type Extension,
  type Range,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view";
import { renderMarkdownToHtml } from "../preview/markdownPreview";
import { renderKatexHtml, renderMermaidSvg } from "../preview/richRenderers";
import { openExternalUrl, resolveImageSrc } from "../tauriApi";

export interface LivePreviewContext {
  theme: "dark" | "light";
  docPath: string | null;
}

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

/** A line that is a display-math block on its own: a `$$` fence or `$$expr$$`. */
function isDisplayMathLine(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed === "$$") return true;
  const m = /^\$\$((?:(?!\$\$)[^\n])+)\$\$$/.exec(trimmed);
  return m !== null && m[1].trim() !== "";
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
  toDOM(): HTMLElement {
    const hr = document.createElement("hr");
    hr.className = "cm-md-hr";
    return hr;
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

class InlineImageWidget extends WidgetType {
  constructor(
    readonly src: string,
    readonly alt: string,
    readonly from: number
  ) {
    super();
  }

  eq(other: InlineImageWidget): boolean {
    return other.src === this.src && other.alt === this.alt && other.from === this.from;
  }

  toDOM(view: EditorView): HTMLElement {
    const wrapper = document.createElement("span");
    wrapper.className = "cm-md-image-wrap";
    wrapper.title = "Click to edit image Markdown";

    const img = document.createElement("img");
    img.src = this.src;
    img.alt = this.alt;
    img.loading = "lazy";
    img.className = "cm-md-image";
    // The image's height is only known once it loads: let CodeMirror re-measure
    // so clicks below it still map to the right line.
    img.addEventListener("load", () => view.requestMeasure());
    wrapper.appendChild(img);

    wrapper.addEventListener("mousedown", (event) => {
      event.preventDefault();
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
    readonly docPath: string | null
  ) {
    super();
  }

  eq(other: BlockTableWidget): boolean {
    return (
      other.rawMarkdown === this.rawMarkdown &&
      other.from === this.from &&
      other.docPath === this.docPath
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const wrapper = document.createElement("div");
    wrapper.className = "cm-md-block-widget cm-md-table-widget markdown-preview";
    wrapper.title = "Click to edit Markdown table";
    wrapper.innerHTML = renderMarkdownToHtml(this.rawMarkdown, this.docPath);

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
    wrapper.title = "Click to edit Mermaid diagram";
    wrapper.textContent = "Rendering diagram...";

    renderMermaidSvg(this.source, this.theme)
      .then((svg) => {
        if (!wrapper.isConnected) return;
        wrapper.innerHTML = svg;
        view.requestMeasure();
      })
      .catch((err) => {
        if (!wrapper.isConnected) return;
        wrapper.classList.add("mf-render-error");
        wrapper.textContent = `Mermaid syntax error: ${String(err)}`;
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
    wrapper.title = "Click to edit LaTeX formula";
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

function buildInlineDecorations(view: EditorView): DecorationSet {
  const decorations: Range<Decoration>[] = [];
  const doc = view.state.doc;
  const ctx = view.state.field(livePreviewContextField);

  for (const { from, to } of view.visibleRanges) {
    const codeRanges: { from: number; to: number }[] = [];

    syntaxTree(view.state).iterate({
      from,
      to,
      enter(node) {
        const type = node.name;
        const active = isRangeActiveInState(view.state, node.from, node.to);

        // Headings (H1-H6)
        if (type in HEADING_CLASSES) {
          const line = doc.lineAt(node.from);
          decorations.push(
            Decoration.line({ class: HEADING_CLASSES[type] }).range(line.from)
          );
          if (!active) {
            const match = line.text.match(/^(#{1,6}\s+)/);
            if (match) {
              decorations.push(
                Decoration.replace({}).range(line.from, line.from + match[1].length)
              );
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

        // Blockquotes
        if (type === "Blockquote") {
          const startLine = doc.lineAt(node.from).number;
          const endLine = doc.lineAt(node.to).number;
          for (let ln = startLine; ln <= endLine; ln++) {
            const line = doc.line(ln);
            decorations.push(Decoration.line({ class: "cm-md-blockquote" }).range(line.from));
            if (!isRangeActiveInState(view.state, line.from, line.to)) {
              const match = line.text.match(/^(\s*>\s?)/);
              if (match) {
                decorations.push(
                  Decoration.replace({}).range(line.from, line.from + match[1].length)
                );
              }
            }
          }
          return;
        }

        // Fenced code blocks
        if (type === "FencedCode") {
          codeRanges.push({ from: node.from, to: node.to });
          const startLine = doc.lineAt(node.from).number;
          const endLine = doc.lineAt(node.to).number;
          for (let ln = startLine; ln <= endLine; ln++) {
            const line = doc.line(ln);
            const cls =
              ln === startLine
                ? "cm-md-codeblock cm-md-codeblock-start"
                : ln === endLine
                  ? "cm-md-codeblock cm-md-codeblock-end"
                  : "cm-md-codeblock";
            decorations.push(Decoration.line({ class: cls }).range(line.from));
          }
          return;
        }

        // Images (![alt](url))
        if (type === "Image" && !active) {
          const raw = doc.sliceString(node.from, node.to);
          const match = raw.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/);
          if (match) {
            const resolved = resolveImageSrc(match[2], ctx.docPath);
            decorations.push(
              Decoration.replace({
                widget: new InlineImageWidget(resolved, match[1], node.from),
              }).range(node.from, node.to)
            );
            return false;
          }
        }

        // Links ([label](url)) — hide syntax when inactive, allow Ctrl/Cmd+Click
        if (type === "Link" && !active) {
          const raw = doc.sliceString(node.from, node.to);
          const match = raw.match(/^\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/);
          if (match) {
            const labelStart = node.from + 1;
            const labelEnd = labelStart + match[1].length;
            decorations.push(Decoration.replace({}).range(node.from, labelStart));
            decorations.push(
              Decoration.mark({
                class: "cm-md-link",
                attributes: { "data-href": match[2], title: `${match[2]} (Ctrl/Cmd + Click)` },
              }).range(labelStart, labelEnd)
            );
            decorations.push(Decoration.replace({}).range(labelEnd, node.to));
            return false;
          }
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

        // Inline code (`code` or ``code``)
        if (type === "InlineCode") {
          codeRanges.push({ from: node.from, to: node.to });
          decorations.push(
            Decoration.mark({ class: "cm-md-inline-code" }).range(node.from, node.to)
          );
          if (!active) {
            const raw = doc.sliceString(node.from, node.to);
            const tickMatch = raw.match(/^(`+)/);
            const delimLen = tickMatch ? tickMatch[1].length : 1;
            if (node.to - node.from > delimLen * 2 && raw.endsWith("`".repeat(delimLen))) {
              decorations.push(Decoration.replace({}).range(node.from, node.from + delimLen));
              decorations.push(Decoration.replace({}).range(node.to - delimLen, node.to));
            }
          }
          return;
        }
      },
    });

    // Inline KaTeX ($...$) on visible inactive lines — excluding code blocks/spans
    const startLine = doc.lineAt(from).number;
    const endLine = doc.lineAt(to).number;
    for (let ln = startLine; ln <= endLine; ln++) {
      const line = doc.line(ln);
      if (!line.text.includes("$")) continue;
      if (isRangeActiveInState(view.state, line.from, line.to)) continue;
      if (isDisplayMathLine(line.text)) continue;

      // $$...$$ inside a paragraph renders as display math (like Split View);
      // $...$ renders inline. The $$ alternative comes first so it wins.
      const regex =
        /(?<!\\)\$\$((?:(?!\$\$)[^\n])+?)\$\$|(?<!\\)\$([^\s$](?:[^$\n]*?[^\s$])?)\$/g;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(line.text)) !== null) {
        const mFrom = line.from + match.index;
        const mTo = mFrom + match[0].length;
        if (isInsideRanges(mFrom, codeRanges)) continue;
        const display = match[1] !== undefined;
        const expression = display ? match[1] : match[2];
        if (!expression.trim()) continue;
        decorations.push(
          Decoration.replace({ widget: new InlineMathWidget(expression, display) }).range(
            mFrom,
            mTo
          )
        );
      }
    }
  }

  return Decoration.set(decorations, true);
}

interface ParsedBlock {
  kind: "table" | "mermaid" | "math";
  from: number;
  to: number;
  content: string;
}

function parseRichBlocks(state: EditorState): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];
  const codeRanges: { from: number; to: number }[] = [];
  const doc = state.doc;

  syntaxTree(state).iterate({
    enter(node) {
      if (node.name === "Table") {
        blocks.push({
          kind: "table",
          from: node.from,
          to: node.to,
          content: doc.sliceString(node.from, node.to),
        });
        return false;
      }

      if (node.name === "FencedCode") {
        codeRanges.push({ from: node.from, to: node.to });
        const firstLine = doc.lineAt(node.from);
        if (/^\s*```mermaid\s*$/i.test(firstLine.text)) {
          const raw = doc.sliceString(node.from, node.to);
          const lines = raw.split("\n");
          const inner = lines
            .slice(1, lines[lines.length - 1].trim().startsWith("```") ? -1 : undefined)
            .join("\n");
          if (inner.trim()) {
            blocks.push({
              kind: "mermaid",
              from: node.from,
              to: node.to,
              content: inner,
            });
          }
        }
        return false;
      }
    },
  });

  // Block KaTeX ($$ ... $$) excluding fenced code blocks
  const fullText = doc.toString();
  if (fullText.includes("$$")) {
    const blockMathRegex = /^\$\$\r?\n([\s\S]+?)\r?\n\$\$\s*$/gm;
    let match: RegExpExecArray | null;
    while ((match = blockMathRegex.exec(fullText)) !== null) {
      const mFrom = match.index;
      const mTo = mFrom + match[0].length;
      if (isInsideRanges(mFrom, codeRanges)) continue;
      blocks.push({
        kind: "math",
        from: mFrom,
        to: mTo,
        content: match[1],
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
          widget: new BlockTableWidget(block.content, block.from, ctx.docPath),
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

    if (tr.docChanged) {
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
      if (update.docChanged || update.selectionSet || update.viewportChanged || contextChanged) {
        this.decorations = buildInlineDecorations(update.view);
      }
    }
  },
  {
    decorations: (v) => v.decorations,
  }
);

const livePreviewLinkClickHandler = EditorView.domEventHandlers({
  click(event) {
    if (!(event.ctrlKey || event.metaKey)) return false;
    const target = event.target as HTMLElement | null;
    const linkEl = target?.closest(".cm-md-link") as HTMLElement | null;
    const href = linkEl?.getAttribute("data-href");
    if (href && /^(https?:|mailto:)/i.test(href)) {
      event.preventDefault();
      openExternalUrl(href).catch(() => {});
      return true;
    }
    return false;
  },
});

export const livePreviewExtension: Extension = [
  livePreviewContextField,
  inlineLivePreviewPlugin,
  blockLivePreviewField,
  livePreviewLinkClickHandler,
];
