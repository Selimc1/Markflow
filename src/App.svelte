<script lang="ts">
  import { onMount } from "svelte";
  import SettingsModal from "./lib/components/SettingsModal.svelte";
  import StatusBar from "./lib/components/StatusBar.svelte";
  import TabBar from "./lib/components/TabBar.svelte";
  import TopBar from "./lib/components/TopBar.svelte";
  import MarkdownEditor from "./lib/editor/MarkdownEditor.svelte";
  import { getTranslations } from "./lib/i18n";
  import { renderMarkdownToHtml } from "./lib/preview/markdownPreview";
  import { hydrateRichBlocks } from "./lib/preview/richRenderers";
  import {
    confirmDiscardChanges,
    getInitialFiles,
    loadSettings,
    askYesNo,
    checkForAppUpdate,
    openExternalUrl,
    openMarkdownDialog,
    readMarkdownFile,
    resolveRelativePath,
    saveMarkdownDialog,
    saveSettings,
    setWindowTitle,
    subscribeFileDrop,
    showError,
    subscribeOpenFilePaths,
    subscribeWindowCloseRequested,
    writeMarkdownFile,
  } from "./lib/tauriApi";
  import {
    DEFAULT_SETTINGS,
    WELCOME_MARKDOWN,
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
      name: partial?.name ?? "Untitled.md",
      content: text,
      savedContent: text,
      lineEnding: partial?.lineEnding ?? "lf",
      hasBom: partial?.hasBom ?? false,
    };
  }

  let settings = $state<AppSettings>({ ...DEFAULT_SETTINGS });
  let tabs = $state<DocumentTab[]>([
    {
      id: "tab-1",
      path: null,
      name: "Welcome.md",
      content: WELCOME_MARKDOWN,
      savedContent: WELCOME_MARKDOWN,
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

  let previewEl = $state<HTMLElement | undefined>(undefined);
  let renderedHtml = $state<string>("");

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

    if (
      tabs.length === 1 &&
      tabs[0].path === null &&
      tabs[0].content === tabs[0].savedContent &&
      (tabs[0].name === "Welcome.md" || tabs[0].name === "Untitled.md")
    ) {
      tabs[0] = {
        ...tabs[0],
        path: opened.path,
        name: opened.name,
        content: opened.content,
        savedContent: opened.content,
        lineEnding: opened.lineEnding,
        hasBom: opened.hasBom,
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

    if (target.content !== target.savedContent) {
      closingTabs.add(id);
      let confirmed = false;
      try {
        confirmed = await confirmDiscardChanges(
          t.unsavedTitle,
          `"${target.name}" ${t.unsavedPrompt}`
        );
      } finally {
        closingTabs.delete(id);
      }
      if (!confirmed) return;
      if (!tabs.some((tab) => tab.id === id)) return;
    }

    clearAutoSaveTimer(id);

    if (tabs.length === 1) {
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

  async function handleOpenFile() {
    try {
      const opened = await openMarkdownDialog();
      if (!opened) return;
      openLoadedFileInTab(opened);
    } catch (error) {
      reportOpenFailure(null, error);
    }
  }

  function reportOpenFailure(path: string | null, error: unknown) {
    const name = path ? path.split(/[\\/]/).pop() : null;
    const text = name ? `${name}\n\n${String(error)}` : String(error);
    flashStatus(`Open failed: ${String(error)}`);
    // A dialog, not only the status bar: otherwise a file opened by double-click
    // that cannot be read just leaves the Welcome page with no visible reason.
    showError("Open failed", text).catch(() => {});
  }

  async function openPaths(paths: string[]) {
    for (const path of paths) {
      if (!/\.(md|markdown|mdown|mkd|txt)$/i.test(path)) continue;
      try {
        const opened = await readMarkdownFile(path);
        openLoadedFileInTab(opened);
      } catch (error) {
        reportOpenFailure(path, error);
      }
    }
  }

  async function handleSaveTab(tab: DocumentTab = activeTab, forceSaveAs = false) {
    try {
      let targetPath = forceSaveAs ? null : tab.path;
      let targetName = tab.name;

      if (!targetPath) {
        // A pending auto-save would write the old file while the dialog is open.
        clearAutoSaveTimer(tab.id);
        targetPath = await saveMarkdownDialog(tab.name);
        if (!targetPath) return;
        const parts = targetPath.split(/[\\/]/);
        targetName = parts[parts.length - 1] || tab.name;
      }

      // Saving onto a file that another tab has open: that tab would later
      // overwrite this save, so it is closed (or the save refused if unsaved).
      const targetNorm = normalizePathForCompare(targetPath);
      const clash = tabs.find(
        (other) =>
          other.id !== tab.id && other.path && normalizePathForCompare(other.path) === targetNorm
      );
      if (clash && clash.content !== clash.savedContent) {
        flashStatus(`Save failed: "${clash.name}" is open with unsaved changes`);
        return;
      }

      // Snapshot content before awaiting disk write to prevent save-in-flight races
      const contentToSave = tab.content;
      await writeMarkdownFile(targetPath, contentToSave, tab.lineEnding, tab.hasBom);
      tab.path = targetPath;
      tab.name = targetName;
      tab.savedContent = contentToSave;
      if (clash) {
        tabs = tabs.filter((other) => other.id !== clash.id);
        if (activeTabId === clash.id) activeTabId = tab.id;
      }
      flashStatus(t.saved);
    } catch (error) {
      flashStatus(`Save failed: ${String(error)}`);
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
        if (liveTab && liveTab.path && liveTab.content !== liveTab.savedContent) {
          handleSaveTab(liveTab);
        }
      }, 1500);
      autoSaveTimers.set(targetId, timer);
    }
  }

  function handleEditorScroll(ratio: number) {
    if (settings.viewMode !== "split" || !previewEl) return;
    const maxScroll = previewEl.scrollHeight - previewEl.clientHeight;
    if (maxScroll > 0) {
      previewEl.scrollTop = ratio * maxScroll;
    }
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
      const id = decodeURIComponent(href.slice(1));
      const heading = previewEl?.querySelector(`[id="${CSS.escape(id)}"]`);
      heading?.scrollIntoView({ behavior: "smooth" });
      return;
    }

    if (/^(https?:|mailto:)/i.test(href)) {
      openExternalUrl(href).catch((err) => {
        flashStatus(`Could not open link: ${String(err)}`);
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
    } else if (key === "n" && !event.shiftKey) {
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

  // Sync OS window title with active document & unsaved state
  $effect(() => {
    const prefix = isDirty ? "• " : "";
    setWindowTitle(`${prefix}${activeTab.name} — Markflow`);
  });

  // Debounced Split View HTML rendering for smooth performance on large files
  $effect(() => {
    if (settings.viewMode !== "split") {
      renderedHtml = "";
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
      settings = await loadSettings();
      if (disposed) return;

      if (settings.checkUpdatesOnStartup) {
        // A dialog instead of the status bar: the status bar can be hidden.
        checkForAppUpdate()
          .then(async (update) => {
            if (!update || disposed) return;
            const version = update.version;
            await update.close();
            const open = await askYesNo(
              t.updates,
              t.updateOpenSettingsPrompt.replace("{version}", version)
            );
            if (open && !disposed) showSettings = true;
          })
          .catch(() => {});
      }

      unlistenDrop = await subscribeFileDrop(
        (hovering) => (isDraggingOver = hovering),
        (paths) => openPaths(paths)
      );

      unlistenOpenFiles = await subscribeOpenFilePaths((paths) => {
        openPaths(paths);
      });

      unlistenClose = await subscribeWindowCloseRequested(
        () => tabs.some((tab) => tab.content !== tab.savedContent),
        () => confirmDiscardChanges(t.unsavedTitle, t.unsavedWindowPrompt)
      );

      if (disposed) {
        unlistenDrop?.();
        unlistenOpenFiles?.();
        unlistenClose?.();
        return;
      }

      const initialPaths = await getInitialFiles();
      if (initialPaths.length > 0) {
        await openPaths(initialPaths);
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

<svelte:window onkeydown={handleGlobalKeydown} />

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
  />

  <TabBar
    {tabs}
    {activeTabId}
    {t}
    onSelect={(id) => (activeTabId = id)}
    onClose={handleCloseTab}
    onNewTab={handleNewTab}
  />

  <main class="workspace" class:split={settings.viewMode === "split"}>
    <section class="editor-pane">
      <MarkdownEditor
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
      hasUnsavedChanges={() => tabs.some((tab) => tab.content !== tab.savedContent)}
    />
  {/if}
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
