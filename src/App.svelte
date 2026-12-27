<script lang="ts">
  import { onMount } from "svelte";
  import AppDialog from "./lib/components/AppDialog.svelte";
  import AppMenu from "./lib/components/AppMenu.svelte";
  import FormatBar from "./lib/components/FormatBar.svelte";
  import SettingsModal from "./lib/components/SettingsModal.svelte";
  import StatusBar from "./lib/components/StatusBar.svelte";
  import TabBar from "./lib/components/TabBar.svelte";
  import TopBar from "./lib/components/TopBar.svelte";
  import { dialogs, showDialog } from "./lib/dialogs.svelte";
  import MarkdownEditor from "./lib/editor/MarkdownEditor.svelte";
  import { setEditorStrings } from "./lib/editorStrings";
  import { describeError, format, getTranslations } from "./lib/i18n";
  import { matchAnchorId, renderMarkdownToHtml } from "./lib/preview/markdownPreview";
  import { hydrateRichBlocks } from "./lib/preview/richRenderers";
  import { buildHtmlExport, printDocument } from "./lib/print";
  import {
    addRecent,
    clearRecent,
    isFirstRun,
    loadRecent,
    loadSession,
    removeRecent,
    saveSession,
  } from "./lib/session";
  import {
    checkForAppUpdate,
    fileStamp,
    getInitialFiles,
    loadSettings,
    openExternalUrl,
    openMarkdownDialog,
    readMarkdownFile,
    resolveRelativePath,
    saveFileDialog,
    savePastedImage,
    saveSettings,
    setWindowTitle,
    subscribeFileDrop,
    subscribeOpenFilePaths,
    subscribeWindowCloseRequested,
    toggleFullscreen,
    writeMarkdownFile,
  } from "./lib/tauriApi";
  import {
    DEFAULT_SETTINGS,
    welcomeMarkdown,
    type AppSettings,
    type DocumentTab,
    type EditorStats,
    type MarkdownFile,
    type ViewMode,
  } from "./lib/types";

  let tabCounter = 1;
  function createTab(partial?: Partial<MarkdownFile>): DocumentTab {
    tabCounter += 1;
    const text = partial?.content ?? "";
    return {
      id: `tab-${tabCounter}`,
      path: partial?.path ?? null,
      name: partial?.name ?? nextUntitledName(),
      content: text,
      savedContent: text,
      lineEnding: partial?.lineEnding ?? "lf",
      hasBom: partial?.hasBom ?? false,
      stamp: partial?.stamp ?? null,
    };
  }

  /** "Untitled.md", then "Untitled 2.md"… so new documents can be told apart. */
  function nextUntitledName(): string {
    const taken = new Set(tabs.map((tab) => tab.name));
    for (let n = 1; ; n++) {
      const name = n === 1 ? `${t.untitled}.md` : `${t.untitled} ${n}.md`;
      if (!taken.has(name)) return name;
    }
  }

  let settings = $state<AppSettings>({ ...DEFAULT_SETTINGS });
  let tabs = $state<DocumentTab[]>([
    {
      id: "tab-1",
      path: null,
      name: "Untitled.md",
      content: "",
      savedContent: "",
      lineEnding: "lf",
      hasBom: false,
    },
  ]);
  let activeTabId = $state<string>("tab-1");

  let stats = $state<EditorStats>({ line: 1, column: 1, words: 0, characters: 0 });
  let showSettings = $state<boolean>(false);
  let statusMessage = $state<string>("");
  let systemPrefersDark = $state<boolean>(true);
  let isDraggingOver = $state<boolean>(false);
  let recentFiles = $state<string[]>(loadRecent());
  let closedPaths = $state<string[]>([]);
  /** Set once startup files are open; only then is the session recorded. */
  let sessionReady = $state<boolean>(false);
  let editor = $state<MarkdownEditor | undefined>(undefined);

  let previewEl = $state<HTMLElement | undefined>(undefined);
  let renderedHtml = $state<string>("");
  /** The preview was just opened: move it to where the editor is. */
  let previewNeedsSync = true;

  let statusTimer: ReturnType<typeof setTimeout> | undefined;
  let previewDebounceTimer: ReturnType<typeof setTimeout> | undefined;
  const autoSaveTimers = new Map<string, ReturnType<typeof setTimeout>>();

  let activeTab = $derived(tabs.find((tab) => tab.id === activeTabId) ?? tabs[0]);
  let openTabIds = $derived(tabs.map((tab) => tab.id));
  let isDirty = $derived(activeTab.content !== activeTab.savedContent);
  let t = $derived(getTranslations(settings.language));
  let resolvedTheme = $derived<"dark" | "light">(
    settings.theme === "system" ? (systemPrefersDark ? "dark" : "light") : settings.theme
  );

  const isTabDirty = (tab: DocumentTab) => tab.content !== tab.savedContent;
  const fileNameOf = (path: string) => path.split(/[\\/]/).pop() || path;

  function showMessage(tone: "info" | "error", title: string, message: string, detail?: string) {
    return showDialog({
      title,
      message,
      detail,
      tone,
      buttons: [{ id: "ok", label: t.ok, kind: "primary" }],
      cancelId: "ok",
    });
  }

  /**
   * Offers to save unsaved documents before they are closed.
   * True means go on (saved, or discarded on purpose); Esc and Cancel stay.
   */
  async function confirmUnsaved(candidates: DocumentTab[]): Promise<boolean> {
    const dirty = candidates.filter(isTabDirty);
    if (dirty.length === 0) return true;
    const answer = await showDialog({
      title: t.unsavedTitle,
      message:
        dirty.length === 1
          ? `${format(t.unsavedOne, { name: dirty[0].name })}\n${t.unsavedNote}`
          : format(t.unsavedMany, { count: dirty.length }),
      detail: dirty.length > 1 ? dirty.map((tab) => tab.name).join("\n") : undefined,
      tone: "warning",
      buttons: [
        { id: "cancel", label: t.cancel },
        { id: "discard", label: t.dontSave, kind: "danger" },
        { id: "save", label: dirty.length > 1 ? t.saveAll : t.save, kind: "primary" },
      ],
      cancelId: "cancel",
    });
    if (answer === "cancel") return false;
    if (answer === "discard") return true;
    for (const tab of dirty) {
      activeTabId = tab.id;
      if (!(await handleSaveTab(tab))) return false;
    }
    return true;
  }

  function flashStatus(message: string) {
    statusMessage = message;
    if (statusTimer) clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      statusMessage = "";
    }, 2400);
  }

  async function applySettings(next: AppSettings) {
    settings = next;
    try {
      await saveSettings(next);
    } catch {
      // Keep UI responsive even if disk write fails
    }
  }

  function handleViewModeChange(mode: ViewMode) {
    applySettings({ ...settings, viewMode: mode });
  }

  function cycleViewMode() {
    const order: ViewMode[] = ["live", "split", "source"];
    const next = order[(order.indexOf(settings.viewMode) + 1) % order.length];
    handleViewModeChange(next);
  }

  function handleThemeToggle() {
    const nextTheme = resolvedTheme === "dark" ? "light" : "dark";
    applySettings({ ...settings, theme: nextTheme });
  }

  function normalizePathForCompare(p: string): string {
    const slashed = p.replace(/\\/g, "/");
    // Only Windows paths (C:/..., //server/share) are case-insensitive.
    return /^([a-zA-Z]:\/|\/\/)/.test(slashed) ? slashed.toLowerCase() : slashed;
  }

  function openLoadedFileInTab(opened: MarkdownFile) {
    if (opened.path) {
      const targetNorm = normalizePathForCompare(opened.path);
      const existing = tabs.find(
        (tab) => tab.path && normalizePathForCompare(tab.path) === targetNorm
      );
      if (existing) {
        activeTabId = existing.id;
        return;
      }
    }

    // An untouched blank or welcome tab makes room for the first real file.
    if (tabs.length === 1 && tabs[0].path === null && !isTabDirty(tabs[0])) {
      tabs[0] = {
        ...tabs[0],
        path: opened.path,
        name: opened.name,
        content: opened.content,
        savedContent: opened.content,
        lineEnding: opened.lineEnding,
        hasBom: opened.hasBom,
        stamp: opened.stamp,
      };
      activeTabId = tabs[0].id;
    } else {
      const nextTab = createTab(opened);
      tabs = [...tabs, nextTab];
      activeTabId = nextTab.id;
    }

    flashStatus(`${t.opened}: ${opened.name}`);
  }

  function handleNewTab() {
    const nextTab = createTab();
    tabs = [...tabs, nextTab];
    activeTabId = nextTab.id;
  }

  function clearAutoSaveTimer(id: string) {
    const timer = autoSaveTimers.get(id);
    if (timer) {
      clearTimeout(timer);
      autoSaveTimers.delete(id);
    }
  }

  const closingTabs = new Set<string>();

  async function handleCloseTab(id: string) {
    // A second Ctrl+W while the confirm dialog is open must not close anything.
    if (closingTabs.has(id)) return;
    const target = tabs.find((tab) => tab.id === id);
    if (!target) return;

    if (isTabDirty(target)) {
      closingTabs.add(id);
      let confirmed = false;
      try {
        confirmed = await confirmUnsaved([target]);
      } finally {
        closingTabs.delete(id);
      }
      if (!confirmed) return;
      if (!tabs.some((tab) => tab.id === id)) return;
    }

    clearAutoSaveTimer(id);
    if (target.path) closedPaths = [...closedPaths, target.path].slice(-20);

    if (tabs.length === 1) {
      tabs = [];
      const fresh = createTab();
      tabs = [fresh];
      activeTabId = fresh.id;
      return;
    }

    const index = tabs.findIndex((tab) => tab.id === id);
    const remaining = tabs.filter((tab) => tab.id !== id);
    tabs = remaining;
    if (activeTabId === id) {
      activeTabId = remaining[Math.max(0, index - 1)].id;
    }
  }

  function switchRelativeTab(delta: number) {
    if (tabs.length <= 1) return;
    const idx = tabs.findIndex((tab) => tab.id === activeTabId);
    const nextIdx = (idx + delta + tabs.length) % tabs.length;
    activeTabId = tabs[nextIdx].id;
  }

  function handleReopenTab() {
    const path = closedPaths.at(-1);
    if (!path) return;
    closedPaths = closedPaths.slice(0, -1);
    openPaths([path]);
  }

  async function handleOpenFile() {
    try {
      await openPaths(await openMarkdownDialog());
    } catch (error) {
      showMessage("error", t.openFailed, describeError(error, t));
    }
  }

  const SUPPORTED = /\.(md|markdown|mdown|mkd|txt)$/i;

  async function openPaths(paths: string[]) {
    for (const path of paths) {
      try {
        if (!SUPPORTED.test(path)) throw new Error(t.errType);
        const opened = await readMarkdownFile(path);
        openLoadedFileInTab(opened);
        if (opened.path) recentFiles = addRecent(recentFiles, opened.path);
      } catch (error) {
        recentFiles = removeRecent(recentFiles, path);
        await showMessage("error", t.openFailed, describeError(error, t), path);
      }
    }
  }

  /** Reopens last time's files, read all at once and shown together. */
  async function restoreSession(activateLast: boolean) {
    const session = loadSession();
    const results = await Promise.allSettled(session.paths.map(readMarkdownFile));
    const files = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
    if (files.length === 0) return;
    tabs = files.map(createTab);
    const last = tabs.find((tab) => tab.path === session.active);
    activeTabId = (activateLast && last ? last : tabs[0]).id;
  }

  /** Puts the version on disk into the tab; the editor keeps cursor and undo. */
  async function reloadTab(tab: DocumentTab) {
    if (!tab.path) return;
    try {
      const fresh = await readMarkdownFile(tab.path);
      tab.content = fresh.content;
      tab.savedContent = fresh.content;
      tab.lineEnding = fresh.lineEnding;
      tab.hasBom = fresh.hasBom;
      tab.stamp = fresh.stamp;
      flashStatus(`${t.reloaded}: ${tab.name}`);
    } catch (error) {
      await showMessage("error", t.openFailed, describeError(error, t), tab.path);
    }
  }

  let checkingDisk = false;

  /**
   * Runs when the window gets focus, so it costs nothing in the background:
   * files that other programs changed are reloaded, or the user is asked when
   * there are unsaved changes here as well.
   */
  async function checkFilesOnDisk() {
    if (checkingDisk || !sessionReady) return;
    checkingDisk = true;
    try {
      for (const tab of [...tabs]) {
        if (!tab.path || !tab.stamp || saveQueue.has(tab.id)) continue;
        const now = await fileStamp(tab.path);
        if (now === null || now === tab.stamp || saveQueue.has(tab.id)) continue;
        if (!isTabDirty(tab)) {
          await reloadTab(tab);
          continue;
        }
        activeTabId = tab.id;
        const answer = await showDialog({
          title: t.changedTitle,
          message: format(t.changedDirty, { name: tab.name }),
          tone: "warning",
          buttons: [
            { id: "disk", label: t.loadDisk, kind: "danger" },
            { id: "mine", label: t.keepMine, kind: "primary" },
          ],
          cancelId: "mine",
        });
        if (answer === "disk") await reloadTab(tab);
        else tab.stamp = now;
      }
    } finally {
      checkingDisk = false;
    }
  }

  /** Saves of one tab run one after another (auto-save next to Ctrl+S). */
  const saveQueue = new Map<string, Promise<boolean>>();

  function handleSaveTab(tab: DocumentTab = activeTab, forceSaveAs = false): Promise<boolean> {
    const previous = saveQueue.get(tab.id) ?? Promise.resolve(true);
    const next = previous.then(() => saveTab(tab, forceSaveAs));
    saveQueue.set(tab.id, next);
    next.finally(() => {
      if (saveQueue.get(tab.id) === next) saveQueue.delete(tab.id);
    });
    return next;
  }

  async function saveTab(tab: DocumentTab, forceSaveAs: boolean): Promise<boolean> {
    let targetPath = forceSaveAs ? null : tab.path;
    try {
      // A pending auto-save must not run while a dialog is open.
      clearAutoSaveTimer(tab.id);

      if (targetPath) {
        const onDisk = await fileStamp(targetPath);
        if (tab.stamp && onDisk && onDisk !== tab.stamp) {
          const answer = await showDialog({
            title: t.changedTitle,
            message: format(t.changedOnSave, { name: tab.name }),
            tone: "warning",
            buttons: [
              { id: "overwrite", label: t.overwrite, kind: "danger" },
              { id: "disk", label: t.loadDisk },
              { id: "cancel", label: t.cancel, kind: "primary" },
            ],
            cancelId: "cancel",
          });
          if (answer === "disk") await reloadTab(tab);
          if (answer !== "overwrite") return false;
        }
      } else {
        targetPath = await saveFileDialog(tab.path ?? tab.name);
        if (!targetPath) return false;
      }

      // Saving onto a file that another tab has open: that tab would later
      // overwrite this save, so it is closed (or the save refused if unsaved).
      const targetNorm = normalizePathForCompare(targetPath);
      const clash = tabs.find(
        (other) =>
          other.id !== tab.id && other.path && normalizePathForCompare(other.path) === targetNorm
      );
      if (clash && isTabDirty(clash)) {
        await showMessage("error", t.saveFailed, format(t.saveClash, { name: clash.name }));
        return false;
      }

      // Snapshot content before awaiting disk write to prevent save-in-flight races
      const contentToSave = tab.content;
      tab.stamp = await writeMarkdownFile(targetPath, contentToSave, tab.lineEnding, tab.hasBom);
      tab.path = targetPath;
      tab.name = fileNameOf(targetPath);
      tab.savedContent = contentToSave;
      recentFiles = addRecent(recentFiles, targetPath);
      if (clash) {
        tabs = tabs.filter((other) => other.id !== clash.id);
        if (activeTabId === clash.id) activeTabId = tab.id;
      }
      flashStatus(t.saved);
      return true;
    } catch (error) {
      await showMessage(
        "error",
        t.saveFailed,
        format(t.saveFailedMsg, { name: targetPath ? fileNameOf(targetPath) : tab.name }),
        describeError(error, t)
      );
      return false;
    }
  }

  async function handlePrint() {
    await printDocument(activeTab.content, activeTab.path);
  }

  async function handleExportHtml() {
    const tab = activeTab;
    const target = await saveFileDialog(
      (tab.path ?? tab.name).replace(/\.[^.\\/]+$/, "") + ".html",
      { name: "HTML", extensions: ["html"] }
    );
    if (!target) return;
    try {
      const title = tab.name.replace(/\.[^.]+$/, "");
      await writeMarkdownFile(target, await buildHtmlExport(tab.content, title), "lf", false);
      flashStatus(`${t.exported}: ${fileNameOf(target)}`);
    } catch (error) {
      await showMessage("error", t.saveFailed, describeError(error, t), target);
    }
  }

  async function handlePasteImage(image: File): Promise<string | null> {
    const tab = activeTab;
    if (!tab.path) {
      const answer = await showDialog({
        title: t.pasteTitle,
        message: t.pasteNeedsFile,
        buttons: [
          { id: "cancel", label: t.cancel },
          { id: "save", label: t.save, kind: "primary" },
        ],
        cancelId: "cancel",
      });
      if (answer !== "save" || !(await handleSaveTab(tab)) || !tab.path) return null;
    }
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const stampText = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    const extension = image.type.split("/")[1]?.replace("jpeg", "jpg").replace(/\W.*$/, "") || "png";
    try {
      return await savePastedImage(tab.path, `image-${stampText}.${extension}`, image);
    } catch (error) {
      await showMessage("error", t.saveFailed, describeError(error, t));
      return null;
    }
  }

  function handleContentChange(nextContent: string) {
    const current = activeTab;
    current.content = nextContent;

    if (settings.autoSave && current.path) {
      const targetId = current.id;
      clearAutoSaveTimer(targetId);
      const timer = setTimeout(() => {
        autoSaveTimers.delete(targetId);
        const liveTab = tabs.find((item) => item.id === targetId);
        // Not while a dialog is open: it may be about this very file.
        if (liveTab?.path && isTabDirty(liveTab) && !dialogs.current) {
          handleSaveTab(liveTab);
        }
      }, 1500);
      autoSaveTimers.set(targetId, timer);
    }
  }

  // Split View scrolls both ways, led by the side the user is working in. Going
  // by scroll events alone, late ones would pull the other side back.
  let scrollLeader: "editor" | "preview" = "editor";

  function syncPreviewToEditor(ratio: number) {
    if (!previewEl) return;
    previewEl.scrollTop = ratio * (previewEl.scrollHeight - previewEl.clientHeight);
  }

  function handleEditorScroll(ratio: number) {
    if (settings.viewMode === "split" && scrollLeader === "editor") syncPreviewToEditor(ratio);
  }

  function handlePreviewScroll() {
    if (!previewEl || scrollLeader !== "preview") return;
    const max = previewEl.scrollHeight - previewEl.clientHeight;
    if (max > 0) editor?.setScrollRatio(previewEl.scrollTop / max);
  }

  async function handlePreviewLinkClick(event: MouseEvent) {
    const target = event.target as HTMLElement | null;
    const anchor = target?.closest("a");
    if (!anchor) return;

    const href = anchor.getAttribute("href");
    if (!href) return;

    // Never allow the WebView to navigate away from Markflow
    event.preventDefault();

    if (href.startsWith("#")) {
      const targets = [...(previewEl?.querySelectorAll("[id]") ?? [])];
      const id = matchAnchorId(href, targets.map((el) => el.id));
      targets.find((el) => el.id === id)?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    await openDocumentLink(href);
  }

  /** Opens a web link in the browser, or a relative Markdown link in a tab. */
  async function openDocumentLink(href: string) {
    if (/^(https?:|mailto:)/i.test(href)) {
      openExternalUrl(href).catch((err) => {
        showMessage("error", t.linkFailed, describeError(err, t), href);
      });
      return;
    }

    // Relative Markdown file link (e.g. [Türkçe](README.tr.md))
    if (activeTab.path && /\.(md|markdown|mdown|mkd|txt)(#.*)?$/i.test(href) && !/^[a-z][a-z0-9+.-]*:/i.test(href)) {
      let cleanRel = href.split("#")[0];
      try {
        cleanRel = decodeURIComponent(cleanRel); // My%20Notes.md
      } catch {
        // keep the raw form
      }
      const resolved = await resolveRelativePath(activeTab.path, cleanRel);
      if (resolved) {
        await openPaths([resolved]);
      }
    }
  }

  function adjustFontSize(delta: number | null) {
    const nextSize = delta === null ? 16 : Math.min(24, Math.max(13, settings.fontSize + delta));
    if (nextSize !== settings.fontSize) {
      applySettings({ ...settings, fontSize: nextSize });
    }
  }

  function handleGlobalKeydown(event: KeyboardEvent) {
    const mod = event.ctrlKey || event.metaKey;
    const lower = event.key.toLowerCase();

    // The WebView's own reload would throw away every unsaved change.
    if (event.key === "F5" || (mod && lower === "r")) {
      event.preventDefault();
      return;
    }
    if (dialogs.current) return;

    if (event.key === "F11") {
      event.preventDefault();
      toggleFullscreen();
      return;
    }

    // Guard against AltGr on Windows (which sets both ctrlKey and altKey)
    if (!mod || event.altKey) return;

    if (event.key === "Tab") {
      event.preventDefault();
      switchRelativeTab(event.shiftKey ? -1 : 1);
      return;
    }

    const key = event.key.toLowerCase();
    if (key === "o" && !event.shiftKey) {
      event.preventDefault();
      handleOpenFile();
    } else if (key === "s") {
      event.preventDefault();
      handleSaveTab(activeTab, event.shiftKey);
    } else if (key === "p") {
      event.preventDefault();
      handlePrint();
    } else if (key === "h" && event.ctrlKey) {
      event.preventDefault();
      editor?.openReplace();
    } else if (key === "t" && event.shiftKey) {
      event.preventDefault();
      handleReopenTab();
    } else if ((key === "n" || key === "t") && !event.shiftKey) {
      event.preventDefault();
      handleNewTab();
    } else if (key === "w" && !event.shiftKey) {
      event.preventDefault();
      handleCloseTab(activeTab.id);
    } else if (key === "e" && !event.shiftKey) {
      event.preventDefault();
      cycleViewMode();
    } else if (key === "," && !event.shiftKey) {
      event.preventDefault();
      // Closing goes through the dialog itself, which stays open during updates.
      if (!showSettings) showSettings = true;
    } else if (event.key === "=" || event.key === "+") {
      event.preventDefault();
      adjustFontSize(1);
    } else if (event.key === "-") {
      event.preventDefault();
      adjustFontSize(-1);
    } else if (event.key === "0") {
      event.preventDefault();
      adjustFontSize(null);
    }
  }

  // Sync theme attribute on document root
  $effect(() => {
    document.documentElement.setAttribute("data-theme", resolvedTheme);
  });

  // Texts inside the editor, and correct Turkish capitals (i -> İ) in CSS
  // ("pre": the editor reads them when its own effects run).
  $effect.pre(() => {
    document.documentElement.lang = settings.language;
    setEditorStrings(t.editor);
  });

  // Remember open files. Only paths are read here, so typing does not trigger it.
  let sessionJson = $derived(
    JSON.stringify({ paths: tabs.flatMap((tab) => tab.path ?? []), active: activeTab.path })
  );
  $effect(() => {
    if (sessionReady) saveSession(JSON.parse(sessionJson));
  });

  // Sync OS window title with active document & unsaved state
  $effect(() => {
    const prefix = isDirty ? "• " : "";
    setWindowTitle(`${prefix}${activeTab.name} — Markflow`);
  });

  // Debounced Split View HTML rendering for smooth performance on large files
  $effect(() => {
    if (settings.viewMode !== "split") {
      renderedHtml = "";
      previewNeedsSync = true;
      return;
    }

    const md = activeTab.content;
    const basePath = activeTab.path;

    if (previewDebounceTimer) clearTimeout(previewDebounceTimer);
    previewDebounceTimer = setTimeout(() => {
      renderedHtml = renderMarkdownToHtml(md, basePath);
    }, 90);

    return () => {
      if (previewDebounceTimer) clearTimeout(previewDebounceTimer);
    };
  });

  // Hydrate lazy Mermaid diagrams & KaTeX formulas on HTML or theme change
  $effect(() => {
    const html = renderedHtml;
    const theme = resolvedTheme;
    if (settings.viewMode === "split" && previewEl && html) {
      queueMicrotask(() => {
        if (previewEl) {
          hydrateRichBlocks(previewEl, theme);
        }
        if (previewNeedsSync) {
          previewNeedsSync = false;
          scrollLeader = "editor";
          const sync = () => {
            if (scrollLeader === "editor") syncPreviewToEditor(editor?.getScrollRatio() ?? 0);
          };
          sync();
          // Again once formulas and diagrams have their final height.
          setTimeout(sync, 400);
        }
      });
    }
  });

  onMount(() => {
    let disposed = false;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    systemPrefersDark = mq.matches;
    const listener = (e: MediaQueryListEvent) => {
      systemPrefersDark = e.matches;
    };
    mq.addEventListener("change", listener);

    let unlistenDrop: (() => void) | undefined;
    let unlistenOpenFiles: (() => void) | undefined;
    let unlistenClose: (() => void) | undefined;

    (async () => {
      // Files are asked for once the listener is in place, so one that arrives
      // in between is not lost. The rest runs side by side.
      const ready = Promise.all([
        subscribeOpenFilePaths((paths) => openPaths(paths)).then(async (stop) => {
          unlistenOpenFiles = stop;
          return await getInitialFiles();
        }),
        subscribeWindowCloseRequested(
          () => tabs.some(isTabDirty),
          () => confirmUnsaved(tabs)
        ).then((stop) => (unlistenClose = stop)),
        subscribeFileDrop(
          (hovering) => (isDraggingOver = hovering),
          (paths) => openPaths(paths)
        ).then((stop) => (unlistenDrop = stop)),
      ]);
      settings = await loadSettings();
      const [initialPaths] = await ready;
      if (disposed) {
        unlistenDrop?.();
        unlistenOpenFiles?.();
        unlistenClose?.();
        return;
      }

      if (isFirstRun()) {
        const welcome = welcomeMarkdown(settings.language);
        tabs[0] = { ...tabs[0], name: "Welcome.md", content: welcome, savedContent: welcome };
      } else {
        tabs[0] = { ...tabs[0], name: `${t.untitled}.md` };
      }

      if (settings.restoreSession) await restoreSession(initialPaths.length === 0);
      await openPaths(initialPaths);
      statusMessage = "";
      sessionReady = true;
      if (disposed) return;

      if (settings.checkUpdatesOnStartup) {
        checkForAppUpdate()
          .then(async (update) => {
            if (!update || disposed) return;
            const version = update.version;
            await update.close();
            const answer = await showDialog({
              title: t.updates,
              message: format(t.updateOpenSettingsPrompt, { version }),
              buttons: [
                { id: "later", label: t.later },
                { id: "open", label: t.openSettings, kind: "primary" },
              ],
              cancelId: "later",
            });
            if (answer === "open" && !disposed) showSettings = true;
          })
          .catch(() => {});
      }
    })();

    return () => {
      disposed = true;
      mq.removeEventListener("change", listener);
      unlistenDrop?.();
      unlistenOpenFiles?.();
      unlistenClose?.();
      for (const timer of autoSaveTimers.values()) clearTimeout(timer);
      autoSaveTimers.clear();
    };
  });
</script>

<svelte:window
  onkeydown={handleGlobalKeydown}
  onfocus={checkFilesOnDisk}
  oncontextmenu={(event) => {
    // The WebView's menu (Reload, Save as, Print) only makes sense on text.
    const target = event.target as HTMLElement;
    const onText = target.closest(".cm-content, input") || !getSelection()?.isCollapsed;
    if (!onText) event.preventDefault();
  }}
/>

<div class="app-shell">
  <TopBar
    fileName={activeTab.name}
    {isDirty}
    viewMode={settings.viewMode}
    {resolvedTheme}
    {t}
    onNew={handleNewTab}
    onOpen={handleOpenFile}
    onSave={() => handleSaveTab()}
    onViewModeChange={handleViewModeChange}
    onThemeToggle={handleThemeToggle}
    onOpenSettings={() => (showSettings = true)}
  >
    {#snippet menu()}
      <AppMenu
        {t}
        recent={recentFiles}
        canReopen={closedPaths.length > 0}
        onOpenRecent={(path) => openPaths([path])}
        onClearRecent={() => (recentFiles = clearRecent())}
        onReopen={handleReopenTab}
        onSaveAs={() => handleSaveTab(activeTab, true)}
        onPrint={handlePrint}
        onExport={handleExportHtml}
        onReplace={() => editor?.openReplace()}
        onFullscreen={toggleFullscreen}
      />
    {/snippet}
  </TopBar>

  <TabBar
    {tabs}
    {activeTabId}
    {t}
    onSelect={(id) => (activeTabId = id)}
    onClose={handleCloseTab}
    onNewTab={handleNewTab}
  />

  {#if settings.showToolbar}
    <FormatBar {t} onCommand={(command) => editor?.runCommand(command)} />
  {/if}

  <main class="workspace" class:split={settings.viewMode === "split"}>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <section
      class="editor-pane"
      onpointermove={() => (scrollLeader = "editor")}
      onkeydown={() => (scrollLeader = "editor")}
    >
      <MarkdownEditor
        bind:this={editor}
        tabId={activeTab.id}
        {openTabIds}
        docPath={activeTab.path}
        content={activeTab.content}
        viewMode={settings.viewMode}
        {resolvedTheme}
        showLineNumbers={settings.lineNumbers}
        fontSize={settings.fontSize}
        maxLineWidth={settings.maxLineWidth}
        onChange={handleContentChange}
        onStatsChange={(s) => (stats = s)}
        onScrollRatio={handleEditorScroll}
        onOpenLink={openDocumentLink}
        spellCheck={settings.spellCheck}
        phrases={t.phrases}
        onPasteImage={handlePasteImage}
      />
    </section>

    {#if settings.viewMode === "split"}
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <section
        class="preview-pane"
        bind:this={previewEl}
        style:font-size="{settings.fontSize}px"
        onclick={handlePreviewLinkClick}
        onscroll={handlePreviewScroll}
        onpointermove={() => (scrollLeader = "preview")}
        onwheel={() => (scrollLeader = "preview")}
      >
        <article class="markdown-preview">
          {@html renderedHtml}
        </article>
      </section>
    {/if}

    {#if isDraggingOver}
      <div class="drop-overlay">
        <div class="drop-card">{t.dropHint}</div>
      </div>
    {/if}
  </main>

  {#if settings.showStatusBar}
    <StatusBar
      {stats}
      lineEnding={activeTab.lineEnding}
      viewMode={settings.viewMode}
      {statusMessage}
      {t}
    />
  {/if}

  {#if showSettings}
    <SettingsModal
      {settings}
      {t}
      onUpdate={applySettings}
      onClose={() => (showSettings = false)}
      confirmUnsaved={() => confirmUnsaved(tabs)}
    />
  {/if}

  <AppDialog />
</div>

<style>
  .app-shell {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    background: var(--mf-bg);
  }

  .workspace {
    position: relative;
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: 1fr;
  }

  .workspace.split {
    grid-template-columns: 1fr 1fr;
  }

  .editor-pane {
    min-width: 0;
    min-height: 0;
    height: 100%;
  }

  .preview-pane {
    min-width: 0;
    min-height: 0;
    height: 100%;
    overflow-y: auto;
    padding: 28px 34px 120px;
    border-left: 1px solid var(--mf-border);
    background: var(--mf-bg);
  }

  .drop-overlay {
    position: absolute;
    inset: 12px;
    border-radius: 14px;
    border: 2px dashed var(--mf-accent);
    background: color-mix(in srgb, var(--mf-bg) 78%, transparent);
    backdrop-filter: blur(4px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 50;
    pointer-events: none;
  }

  .drop-card {
    padding: 14px 24px;
    border-radius: 12px;
    background: var(--mf-surface);
    border: 1px solid var(--mf-accent);
    color: var(--mf-text);
    font-size: 14px;
    font-weight: 600;
  }
</style>
