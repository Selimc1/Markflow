<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
  import {
    insertNewlineContinueMarkupCommand,
    markdown,
    markdownLanguage,
  } from "@codemirror/lang-markdown";
  import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
  import { languages } from "@codemirror/language-data";
  import { openSearchPanel, searchKeymap } from "@codemirror/search";
  import { lightCursorBlink } from "./cursorBlink";
  import { runBlockCommand, type FormatCommand } from "./formatCommands";
  import { Compartment, EditorSelection, EditorState, Prec } from "@codemirror/state";
  import {
    EditorView,
    drawSelection,
    highlightActiveLine,
    keymap,
    lineNumbers as cmLineNumbers,
  } from "@codemirror/view";
  import { tags } from "@lezer/highlight";
  import {
    livePreviewExtension,
    livePreviewOpenLink,
    setLivePreviewContext,
    singleTildeStrikethrough,
  } from "./livePreview";
  import type { EditorStats, ViewMode } from "../types";

  interface Props {
    tabId: string;
    openTabIds: string[];
    docPath: string | null;
    content: string;
    viewMode: ViewMode;
    resolvedTheme: "dark" | "light";
    showLineNumbers: boolean;
    fontSize: number;
    maxLineWidth: number;
    onChange: (value: string) => void;
    onStatsChange: (stats: EditorStats) => void;
    onScrollRatio?: (ratio: number) => void;
    onOpenLink?: (href: string) => void;
    spellCheck: boolean;
    /** Translations of CodeMirror's own texts (search panel). */
    phrases: Record<string, string>;
    /** Stores a pasted image; returns the link target, or null to cancel. */
    onPasteImage?: (image: File) => Promise<string | null>;
  }

  let {
    tabId,
    openTabIds,
    docPath,
    content,
    viewMode,
    resolvedTheme,
    showLineNumbers,
    fontSize,
    maxLineWidth,
    onChange,
    onStatsChange,
    onScrollRatio,
    onOpenLink,
    spellCheck,
    phrases,
    onPasteImage,
  }: Props = $props();

  let hostEl: HTMLDivElement | undefined;
  let view: EditorView | undefined;
  let currentTabId = "";
  let currentDocPath: string | null = null;

  interface TabEditorCache {
    state: EditorState;
    scrollTop: number;
    words: number;
    characters: number;
  }

  const tabCache = new Map<string, TabEditorCache>();
  let cachedWords = 0;
  let cachedChars = 0;

  const livePreviewCompartment = new Compartment();
  const lineNumbersCompartment = new Compartment();
  const localeCompartment = new Compartment();

  const markdownHighlightStyle = HighlightStyle.define([
    { tag: tags.heading1, fontWeight: "700", color: "var(--mf-heading)" },
    { tag: tags.heading2, fontWeight: "700", color: "var(--mf-heading)" },
    { tag: tags.heading3, fontWeight: "600", color: "var(--mf-heading)" },
    { tag: tags.heading4, fontWeight: "600", color: "var(--mf-heading)" },
    { tag: tags.strong, fontWeight: "700", color: "var(--mf-text)" },
    { tag: tags.emphasis, fontStyle: "italic", color: "var(--mf-text)" },
    { tag: tags.strikethrough, textDecoration: "line-through", color: "var(--mf-muted)" },
    { tag: tags.link, color: "var(--mf-accent)", textDecoration: "underline" },
    { tag: tags.url, color: "var(--mf-accent)" },
    { tag: tags.monospace, fontFamily: "var(--mf-mono)", color: "var(--mf-code-text)" },
    { tag: tags.quote, color: "var(--mf-muted)", fontStyle: "italic" },
    { tag: tags.processingInstruction, color: "var(--mf-syntax-marker)" },
    { tag: tags.meta, color: "var(--mf-syntax-marker)" },
    { tag: tags.keyword, color: "var(--mf-accent)" },
    { tag: tags.string, color: "var(--mf-code-string)" },
    { tag: tags.comment, color: "var(--mf-muted)", fontStyle: "italic" },
    { tag: tags.number, color: "var(--mf-code-number)" },
  ]);

  function wrapSelection(editorView: EditorView, before: string, after = before): boolean {
    const { state } = editorView;
    const range = state.selection.main;
    const selected = state.sliceDoc(range.from, range.to);

    if (
      selected.startsWith(before) &&
      selected.endsWith(after) &&
      selected.length >= before.length + after.length
    ) {
      const inner = selected.slice(before.length, selected.length - after.length);
      editorView.dispatch({
        changes: { from: range.from, to: range.to, insert: inner },
        selection: EditorSelection.range(range.from, range.from + inner.length),
      });
      return true;
    }

    // After a wrap the selection sits inside the markers: unwrap from outside.
    const outerFrom = range.from - before.length;
    const outerTo = range.to + after.length;
    // A single-char marker (*) touching a run of two (**x**) is bold, not italic.
    let leftRun = 0;
    while (
      before.length === 1 &&
      range.from - leftRun - 1 >= 0 &&
      state.sliceDoc(range.from - leftRun - 1, range.from - leftRun) === before) {
      leftRun += 1;
    }
    const singleMarkerOk = before.length !== 1 || leftRun % 2 === 1;
    if (
      singleMarkerOk &&
      outerFrom >= 0 &&
      outerTo <= state.doc.length &&
      state.sliceDoc(outerFrom, range.from) === before &&
      state.sliceDoc(range.to, outerTo) === after
    ) {
      editorView.dispatch({
        changes: [
          { from: outerFrom, to: range.from, insert: "" },
          { from: range.to, to: outerTo, insert: "" },
        ],
        selection: EditorSelection.range(outerFrom, outerFrom + selected.length),
      });
      return true;
    }

    const insert = `${before}${selected}${after}`;
    editorView.dispatch({
      changes: { from: range.from, to: range.to, insert },
      selection: EditorSelection.range(
        range.from + before.length,
        range.from + before.length + selected.length
      ),
    });
    return true;
  }

  function insertLink(editorView: EditorView, prefix = ""): boolean {
    const { state } = editorView;
    const range = state.selection.main;
    const selected = state.sliceDoc(range.from, range.to);
    const label = selected || "text";
    const insert = `${prefix}[${label}](https://)`;
    const urlStart = range.from + prefix.length + label.length + 3;
    editorView.dispatch({
      changes: { from: range.from, to: range.to, insert },
      selection: EditorSelection.range(urlStart, urlStart + 8),
    });
    return true;
  }

  // `export function` makes these callable through bind:this.
  export function focus() {
    view?.focus();
  }

  export function runCommand(command: FormatCommand) {
    if (!view) return;
    if (command === "bold") wrapSelection(view, "**");
    else if (command === "italic") wrapSelection(view, "*");
    else if (command === "strike") wrapSelection(view, "~~");
    else if (command === "code") wrapSelection(view, "`");
    else if (command === "link") insertLink(view);
    else if (command === "image") insertLink(view, "!");
    else runBlockCommand(view, command);
    view.focus();
  }

  export function openReplace() {
    if (!view) return;
    openSearchPanel(view);
    view.dom.querySelector<HTMLInputElement>(".cm-search [name=replace]")?.focus();
  }

  export function getScrollRatio(): number {
    if (!view) return 0;
    const { scrollTop, scrollHeight, clientHeight } = view.scrollDOM;
    return scrollHeight > clientHeight ? scrollTop / (scrollHeight - clientHeight) : 0;
  }

  export function setScrollRatio(ratio: number) {
    if (!view) return;
    const { scrollHeight, clientHeight } = view.scrollDOM;
    view.scrollDOM.scrollTop = ratio * (scrollHeight - clientHeight);
  }

  /** Spell check and CodeMirror's own texts. */
  function localeExtensions() {
    return [
      EditorState.phrases.of(phrases),
      EditorView.contentAttributes.of({
        spellcheck: String(spellCheck),
        lang: document.documentElement.lang,
      }),
    ];
  }

  function handlePaste(event: ClipboardEvent, editorView: EditorView): boolean {
    const data = event.clipboardData;
    const image = [...(data?.files ?? [])].find((file) => file.type.startsWith("image/"));
    // Office apps add a picture of copied text: the text wins.
    if (!image || !onPasteImage || data?.getData("text/plain")) return false;
    event.preventDefault();
    onPasteImage(image).then((target) => {
      if (target) editorView.dispatch(editorView.state.replaceSelection(`![](${target})`));
    });
    return true;
  }

  const formattingKeymap = keymap.of([
    { key: "Mod-b", run: (v) => wrapSelection(v, "**") },
    { key: "Mod-i", run: (v) => wrapSelection(v, "*") },
    { key: "Mod-`", run: (v) => wrapSelection(v, "`") },
    { key: "Mod-Shift-x", run: (v) => wrapSelection(v, "~~") },
    { key: "Mod-k", run: (v) => insertLink(v) },
  ]);

  function countWordsFast(text: string): number {
    let words = 0;
    let inWord = false;
    for (let i = 0; i < text.length; i++) {
      const code = text.charCodeAt(i);
      const isSpace = code === 32 || code === 10 || code === 13 || code === 9;
      if (isSpace) {
        inWord = false;
      } else if (!inWord) {
        inWord = true;
        words += 1;
      }
    }
    return words;
  }

  function emitStats(state: EditorState, recountDoc: boolean) {
    if (recountDoc) {
      const text = state.doc.toString();
      cachedWords = countWordsFast(text);
      cachedChars = text.length;
    }
    const head = state.selection.main.head;
    const lineObj = state.doc.lineAt(head);
    onStatsChange({
      line: lineObj.number,
      column: head - lineObj.from + 1,
      words: cachedWords,
      characters: cachedChars,
    });
  }

  function createEditorState(initialDoc: string): EditorState {
    return EditorState.create({
      doc: initialDoc,
      extensions: [
        history(),
        drawSelection(),
        lightCursorBlink,
        highlightActiveLine(),
        EditorView.lineWrapping,
        formattingKeymap,
        // Enter on an empty list item leaves the list (the default first turns
        // it into a loose list by inserting a blank line).
        Prec.highest(
          keymap.of([
            { key: "Enter", run: insertNewlineContinueMarkupCommand({ nonTightLists: false }) },
          ])
        ),
        livePreviewOpenLink.of((href) => onOpenLink?.(href)),
        keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
        markdown({
          base: markdownLanguage,
          codeLanguages: languages,
          extensions: [singleTildeStrikethrough],
        }),
        syntaxHighlighting(markdownHighlightStyle),
        livePreviewCompartment.of(viewMode === "live" ? livePreviewExtension : []),
        lineNumbersCompartment.of(showLineNumbers ? cmLineNumbers() : []),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChange(update.state.doc.toString());
            emitStats(update.state, true);
          } else if (update.selectionSet) {
            emitStats(update.state, false);
          }
        }),
        localeCompartment.of(localeExtensions()),
        EditorView.domEventHandlers({
          paste: handlePaste,
          scroll: (_event, editorView) => {
            if (!onScrollRatio) return;
            const scroller = editorView.scrollDOM;
            const maxScroll = scroller.scrollHeight - scroller.clientHeight;
            if (maxScroll > 0) {
              onScrollRatio(scroller.scrollTop / maxScroll);
            }
          },
        }),
      ],
    });
  }

  function syncActiveContext(editorView: EditorView) {
    const effects = [
      livePreviewCompartment.reconfigure(viewMode === "live" ? livePreviewExtension : []),
      lineNumbersCompartment.reconfigure(showLineNumbers ? cmLineNumbers() : []),
      localeCompartment.reconfigure(localeExtensions()),
    ];
    editorView.dispatch({ effects });
    if (viewMode === "live") {
      editorView.dispatch({
        effects: setLivePreviewContext.of({ theme: resolvedTheme, docPath }),
      });
    }
  }

  onMount(() => {
    if (!hostEl) return;

    currentTabId = tabId;
    currentDocPath = docPath;
    const initialState = createEditorState(content);
    view = new EditorView({
      state: initialState,
      parent: hostEl,
    });

    syncActiveContext(view);
    emitStats(view.state, true);
    view.focus();
  });

  // Swap per-tab EditorState + scroll position when switching tabs
  $effect(() => {
    const nextId = tabId;
    if (!view || nextId === currentTabId) return;

    if (currentTabId) {
      tabCache.set(currentTabId, {
        state: view.state,
        scrollTop: view.scrollDOM.scrollTop,
        words: cachedWords,
        characters: cachedChars,
      });
    }

    currentTabId = nextId;
    currentDocPath = docPath;
    const cached = tabCache.get(nextId);
    if (cached && cached.state.doc.toString() === content) {
      view.setState(cached.state);
      cachedWords = cached.words;
      cachedChars = cached.characters;
      syncActiveContext(view);
      emitStats(view.state, false);
      requestAnimationFrame(() => {
        // Skip if the user already moved on to another tab.
        if (view && currentTabId === nextId) view.scrollDOM.scrollTop = cached.scrollTop;
      });
    } else {
      const freshState = createEditorState(content);
      view.setState(freshState);
      syncActiveContext(view);
      emitStats(view.state, true);
      view.scrollDOM.scrollTop = 0;
    }
    // A new or opened document is ready for typing at once.
    view.focus();
  });

  // Sync external document replacement within the same tab (e.g., loading a file into the welcome tab)
  $effect(() => {
    if (!view) return;
    const current = view.state.doc.toString();
    if (content === current || tabId !== currentTabId) return;
    if (docPath !== null && docPath === currentDocPath) {
      // Same file, newer version from disk: replace only what differs, so the
      // cursor, the scroll position and undo survive.
      let from = 0;
      const max = Math.min(current.length, content.length);
      while (from < max && current[from] === content[from]) from += 1;
      let tail = 0;
      while (tail < max - from && current.at(-1 - tail) === content.at(-1 - tail)) tail += 1;
      view.dispatch({
        changes: {
          from,
          to: current.length - tail,
          insert: content.slice(from, content.length - tail),
        },
      });
    } else {
      currentDocPath = docPath;
      const freshState = createEditorState(content);
      view.setState(freshState);
      syncActiveContext(view);
      emitStats(view.state, true);
      view.scrollDOM.scrollTop = 0;
    }
  });

  // Clean up closed tabs from cache to keep memory minimal
  $effect(() => {
    const valid = new Set(openTabIds);
    for (const id of tabCache.keys()) {
      if (!valid.has(id)) {
        tabCache.delete(id);
      }
    }
  });

  // Reconfigure viewMode, lineNumbers, theme, and docPath without remounting
  $effect(() => {
    const _mode = viewMode;
    const _nums = showLineNumbers;
    const _theme = resolvedTheme;
    const _path = docPath;
    const _spell = spellCheck;
    const _phrases = phrases;
    if (!view) return;
    void _mode;
    void _nums;
    void _theme;
    void _path;
    void _spell;
    void _phrases;
    if (tabId === currentTabId) currentDocPath = docPath;
    syncActiveContext(view);
  });

  onDestroy(() => {
    tabCache.clear();
    view?.destroy();
  });
</script>

<div
  class="editor-host"
  class:is-live={viewMode === "live"}
  class:is-source={viewMode === "source"}
  style:--mf-editor-font-size="{fontSize}px"
  style:--mf-editor-max-width={maxLineWidth > 0 && viewMode !== "split" ? `${maxLineWidth}px` : "100%"}
  bind:this={hostEl}
></div>

<style>
  .editor-host {
    height: 100%;
    width: 100%;
    overflow: hidden;
    background: var(--mf-bg);
  }

  .editor-host :global(.cm-editor) {
    height: 100%;
    background: transparent;
    color: var(--mf-text);
    font-size: var(--mf-editor-font-size, 16px);
    outline: none;
  }

  .editor-host :global(.cm-scroller) {
    overflow: auto;
    font-family: var(--mf-sans);
    line-height: 1.72;
    padding: 28px 24px 120px;
  }

  .editor-host.is-source :global(.cm-scroller) {
    font-family: var(--mf-mono);
    font-size: calc(var(--mf-editor-font-size, 16px) - 1px);
    line-height: 1.65;
  }

  .editor-host :global(.cm-content) {
    max-width: var(--mf-editor-max-width, 820px);
    margin: 0 auto;
    caret-color: var(--mf-accent);
  }

  /* Blinking is done by lightCursorBlink */
  .editor-host :global(.cm-cursorLayer) {
    animation: none !important;
  }

  .editor-host :global(.cm-cursor) {
    border-left: 2px solid var(--mf-accent);
  }

  .editor-host :global(.cm-activeLine) {
    background: var(--mf-active-line);
    border-radius: 4px;
  }

  .editor-host :global(.cm-gutters) {
    background: transparent;
    border-right: 1px solid var(--mf-border-subtle);
    color: var(--mf-muted);
    padding-right: 8px;
  }

  /* drawSelection() paints the selection; styling native ::selection too would
     outrank its "hide native selection" rule and paint it twice. */
  .editor-host :global(.cm-selectionBackground) {
    background: var(--mf-selection) !important;
  }

  /* Styled Find & Replace Panel (Ctrl/Cmd + F) */
  .editor-host :global(.cm-panels) {
    background: var(--mf-surface);
    color: var(--mf-text);
    border-color: var(--mf-border);
  }

  .editor-host :global(.cm-panels-bottom) {
    border-top: 1px solid var(--mf-border);
  }

  .editor-host :global(.cm-search) {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding: 8px 12px;
    font-family: var(--mf-sans);
    font-size: 12.5px;
  }

  .editor-host :global(.cm-textfield) {
    background: var(--mf-bg);
    color: var(--mf-text);
    border: 1px solid var(--mf-border);
    border-radius: 6px;
    padding: 4px 8px;
    font-size: 12.5px;
    outline: none;
  }

  .editor-host :global(.cm-textfield:focus) {
    border-color: var(--mf-accent);
  }

  .editor-host :global(.cm-button) {
    background: var(--mf-surface-subtle);
    background-image: none;
    color: var(--mf-text);
    border: 1px solid var(--mf-border);
    border-radius: 6px;
    padding: 4px 10px;
    font-size: 12px;
    cursor: pointer;
  }

  .editor-host :global(.cm-button:hover) {
    background: var(--mf-hover);
    border-color: var(--mf-accent);
  }

  .editor-host :global(.cm-panel.cm-search button[name="close"]) {
    color: var(--mf-muted);
    background: transparent;
    border: none;
    font-size: 16px;
    cursor: pointer;
  }

  .editor-host :global(.cm-panel.cm-search label) {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: var(--mf-muted);
    font-size: 12px;
  }

  /* Live Preview Typographic Decorations */
  .editor-host :global(.cm-md-h1) {
    font-size: 1.9em;
    font-weight: 700;
    line-height: 1.3;
    padding-top: 0.45em;
    padding-bottom: 0.2em;
    letter-spacing: -0.02em;
    color: var(--mf-heading);
  }

  .editor-host :global(.cm-md-h2) {
    font-size: 1.48em;
    font-weight: 700;
    line-height: 1.35;
    padding-top: 0.4em;
    padding-bottom: 0.15em;
    letter-spacing: -0.015em;
    color: var(--mf-heading);
  }

  .editor-host :global(.cm-md-h3) {
    font-size: 1.22em;
    font-weight: 600;
    line-height: 1.4;
    padding-top: 0.3em;
    color: var(--mf-heading);
  }

  .editor-host :global(.cm-md-h4),
  .editor-host :global(.cm-md-h5),
  .editor-host :global(.cm-md-h6) {
    font-size: 1.06em;
    font-weight: 600;
    color: var(--mf-heading);
  }

  .editor-host :global(.cm-md-strong) {
    font-weight: 700;
  }

  .editor-host :global(.cm-md-em) {
    font-style: italic;
  }

  .editor-host :global(.cm-md-strike) {
    text-decoration: line-through;
    color: var(--mf-muted);
  }

  .editor-host :global(.cm-md-link) {
    color: var(--mf-accent);
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
  }

  .editor-host :global(.cm-md-image-wrap) {
    display: inline-block;
    margin: 6px 0;
    cursor: pointer;
  }

  .editor-host :global(.cm-md-image) {
    max-width: 100%;
    max-height: 460px;
    border-radius: 8px;
    border: 1px solid var(--mf-border-subtle);
    display: block;
  }

  .editor-host :global(.cm-md-inline-code) {
    font-family: var(--mf-mono);
    font-size: 0.88em;
    background: var(--mf-code-bg);
    color: var(--mf-code-text);
    padding: 0.12em 0.4em;
    border-radius: 5px;
    border: 1px solid var(--mf-border-subtle);
  }

  .editor-host :global(.cm-md-blockquote) {
    border-left: 3px solid var(--mf-accent);
    padding-left: 14px !important;
    color: var(--mf-muted);
    background: var(--mf-surface-subtle);
  }

  .editor-host :global(.cm-md-callout) {
    border-left: 3.5px solid var(--mf-callout-color, var(--mf-accent));
    background: var(--mf-callout-bg, var(--mf-surface-subtle));
    color: var(--mf-text);
    padding-left: 14px !important;
    padding-right: 12px !important;
  }

  .editor-host :global(.cm-md-callout-start) {
    border-top-right-radius: 8px;
    padding-top: 6px;
  }

  .editor-host :global(.cm-md-callout-end) {
    border-bottom-right-radius: 8px;
    padding-bottom: 6px;
  }

  .editor-host :global(.cm-md-callout-title) {
    font-weight: 700;
    font-size: 0.9em;
    letter-spacing: 0.02em;
    color: var(--mf-callout-color, var(--mf-accent));
  }

  .editor-host :global(.cm-md-bullet) {
    display: inline-block;
    color: var(--mf-accent);
    font-weight: 700;
    font-size: 1.05em;
    padding-right: 2px;
  }

  .editor-host :global(.cm-md-codeblock) {
    font-family: var(--mf-mono);
    font-size: 0.9em;
    background: var(--mf-code-bg);
    padding-left: 12px !important;
    padding-right: 12px !important;
  }

  .editor-host :global(.cm-md-codeblock-start) {
    border-top-left-radius: 8px;
    border-top-right-radius: 8px;
    padding-top: 6px;
  }

  .editor-host :global(.cm-md-codeblock-end) {
    border-bottom-left-radius: 8px;
    border-bottom-right-radius: 8px;
    padding-bottom: 6px;
  }

  .editor-host :global(.cm-md-codeblock-fence-hidden) {
    line-height: 1.1;
    min-height: 6px;
  }

  .editor-host :global(.cm-md-code-lang) {
    display: inline-block;
    font-family: var(--mf-mono);
    font-size: 11px;
    color: var(--mf-muted);
    opacity: 0.85;
    text-transform: lowercase;
    user-select: none;
  }

  .editor-host :global(.cm-md-footnote-ref) {
    color: var(--mf-accent);
    font-size: 0.78em;
    line-height: 0;
    vertical-align: super;
    font-weight: 600;
    text-decoration: none;
  }

  .editor-host :global(.cm-md-footnote-def) {
    border-left: 2px solid var(--mf-border);
    padding-left: 10px !important;
    font-size: 0.92em;
    color: var(--mf-muted);
  }

  .editor-host :global(.cm-md-footnote-label) {
    font-family: var(--mf-mono);
    font-size: 0.92em;
    font-weight: 600;
    color: var(--mf-accent);
    text-decoration: none;
  }

  .editor-host :global(.cm-md-checkbox) {
    accent-color: var(--mf-accent);
    width: 15px;
    height: 15px;
    vertical-align: middle;
    margin-right: 4px;
    cursor: pointer;
    border-radius: 4px;
  }

  .editor-host :global(.cm-md-task-done) {
    text-decoration: line-through;
    color: var(--mf-muted);
  }

  .editor-host :global(.cm-md-hr) {
    display: inline-block;
    width: 100%;
    border: none;
    border-top: 1px solid var(--mf-border);
    margin: 12px 0;
    vertical-align: middle;
  }
</style>
