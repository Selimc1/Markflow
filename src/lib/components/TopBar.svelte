<script lang="ts">
  import type { Translations } from "../i18n";
  import type { ViewMode } from "../types";

  interface Props {
    fileName: string;
    isDirty: boolean;
    viewMode: ViewMode;
    resolvedTheme: "dark" | "light";
    t: Translations;
    onNew: () => void;
    onOpen: () => void;
    onSave: () => void;
    onViewModeChange: (mode: ViewMode) => void;
    onThemeToggle: () => void;
    onOpenSettings: () => void;
  }

  let {
    fileName,
    isDirty,
    viewMode,
    resolvedTheme,
    t,
    onNew,
    onOpen,
    onSave,
    onViewModeChange,
    onThemeToggle,
    onOpenSettings,
  }: Props = $props();

  let modes = $derived<{ id: ViewMode; label: string; title: string }[]>([
    { id: "live", label: t.modeLive, title: `${t.modeLiveFull} (Ctrl/Cmd + E)` },
    { id: "split", label: t.modeSplit, title: `${t.modeSplitFull} (Ctrl/Cmd + E)` },
    { id: "source", label: t.modeSource, title: `${t.modeSourceFull} (Ctrl/Cmd + E)` },
  ]);
</script>

<header class="topbar">
  <div class="topbar-left">
    <div class="brand" title="Markflow">
      <svg class="brand-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="2.5" y="3.5" width="19" height="17" rx="4.5" stroke="currentColor" stroke-width="1.8" />
        <path
          d="M6.5 15.5V8.5L10 12.5L13.5 8.5V15.5M17.5 8.5V15.5M17.5 15.5L15.5 13.5M17.5 15.5L19.5 13.5"
          stroke="currentColor"
          stroke-width="1.7"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </div>

    <div class="action-group">
      <button class="icon-btn" onclick={onNew} title={t.newDoc} aria-label={t.newDoc}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M14 3v5h5M12 11v6M9 14h6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>

      <button class="icon-btn" onclick={onOpen} title={t.openFile} aria-label={t.openFile}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>

      <button
        class="icon-btn"
        class:has-changes={isDirty}
        onclick={onSave}
        title={t.saveFile}
        aria-label={t.saveFile}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" stroke-linecap="round" stroke-linejoin="round" />
          <path d="M17 21v-8H7v8M7 3v5h8" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>
    </div>

    <div class="doc-pill" title={fileName}>
      <span class="doc-name">{fileName}</span>
      {#if isDirty}
        <span class="dirty-dot" title={t.unsavedChanges}></span>
      {/if}
    </div>
  </div>

  <div class="topbar-center">
    <div class="mode-switcher" role="tablist" aria-label={t.editorViewMode}>
      {#each modes as mode}
        <button
          role="tab"
          aria-selected={viewMode === mode.id}
          class="mode-btn"
          class:active={viewMode === mode.id}
          title={mode.title}
          onclick={() => onViewModeChange(mode.id)}
        >
          {#if mode.id === "live"}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
              <circle cx="12" cy="12" r="2.5" />
            </svg>
          {:else if mode.id === "split"}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <rect x="3" y="4" width="18" height="16" rx="2.5" />
              <path d="M12 4v16" />
            </svg>
          {:else}
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          {/if}
          <span>{mode.label}</span>
        </button>
      {/each}
    </div>
  </div>

  <div class="topbar-right">
    <button
      class="icon-btn"
      onclick={onThemeToggle}
      title={resolvedTheme === "dark" ? t.switchToLight : t.switchToDark}
      aria-label={resolvedTheme === "dark" ? t.switchToLight : t.switchToDark}
    >
      {#if resolvedTheme === "dark"}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" stroke-linecap="round" />
        </svg>
      {:else}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      {/if}
    </button>

    <button
      class="icon-btn"
      onclick={onOpenSettings}
      title={t.settings}
      aria-label={t.settings}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
        <circle cx="12" cy="12" r="3" />
        <path
          d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>
  </div>
</header>

<style>
  .topbar {
    height: 48px;
    padding: 0 14px;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 12px;
    background: var(--mf-surface);
    border-bottom: 1px solid var(--mf-border);
    user-select: none;
    flex-shrink: 0;
  }

  .topbar-left,
  .topbar-right {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .topbar-right {
    justify-content: flex-end;
  }

  .brand {
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--mf-accent);
    padding-right: 4px;
  }

  .brand-icon {
    width: 22px;
    height: 22px;
  }

  .action-group {
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 2px;
    background: var(--mf-surface-subtle);
    border: 1px solid var(--mf-border-subtle);
    border-radius: 9px;
  }

  .icon-btn {
    width: 30px;
    height: 28px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: none;
    background: transparent;
    color: var(--mf-muted);
    border-radius: 7px;
    cursor: pointer;
    transition: background 140ms ease, color 140ms ease;
  }

  .icon-btn svg {
    width: 16px;
    height: 16px;
  }

  .icon-btn:hover {
    background: var(--mf-hover);
    color: var(--mf-text);
  }

  .icon-btn.has-changes {
    color: var(--mf-accent);
  }

  .doc-pill {
    display: flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    padding: 4px 10px;
    border-radius: 8px;
    font-size: 13px;
    font-weight: 500;
    color: var(--mf-text);
  }

  .doc-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .dirty-dot {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: var(--mf-accent);
    flex-shrink: 0;
  }

  .mode-switcher {
    display: inline-flex;
    align-items: center;
    padding: 3px;
    background: var(--mf-surface-subtle);
    border: 1px solid var(--mf-border);
    border-radius: 10px;
    gap: 2px;
  }

  .mode-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 28px;
    padding: 0 11px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: var(--mf-muted);
    font-size: 12.5px;
    font-weight: 500;
    cursor: pointer;
    transition: background 140ms ease, color 140ms ease, box-shadow 140ms ease;
  }

  .mode-btn svg {
    width: 14px;
    height: 14px;
  }

  .mode-btn:hover {
    color: var(--mf-text);
  }

  .mode-btn.active {
    background: var(--mf-bg);
    color: var(--mf-text);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.16);
  }

  @media (max-width: 720px) {
    .mode-btn span {
      display: none;
    }
    .mode-btn {
      padding: 0 8px;
    }
  }
</style>
