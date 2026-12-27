<script lang="ts">
  import type { Translations } from "../i18n";
  import type { EditorStats, LineEnding, ViewMode } from "../types";

  interface Props {
    stats: EditorStats;
    lineEnding: LineEnding;
    viewMode: ViewMode;
    statusMessage: string;
    t: Translations;
  }

  let { stats, lineEnding, viewMode, statusMessage, t }: Props = $props();

  let modeLabel = $derived(
    viewMode === "live"
      ? t.modeLiveFull
      : viewMode === "split"
        ? t.modeSplitFull
        : t.modeSourceFull
  );
</script>

<footer class="statusbar">
  <div class="status-left">
    <span class="status-badge">{modeLabel}</span>
    {#if statusMessage}
      <span class="status-note">{statusMessage}</span>
    {/if}
  </div>

  <div class="status-right">
    <span>{t.line} {stats.line}, {t.column} {stats.column}</span>
    <span class="sep">·</span>
    <span>{stats.words} {t.words}</span>
    <span class="sep">·</span>
    <span>{stats.characters} {t.chars}</span>
    <span class="sep">·</span>
    <span class="eol">{lineEnding.toUpperCase()}</span>
    <span class="sep">·</span>
    <span>UTF-8</span>
  </div>
</footer>

<style>
  .statusbar {
    height: 28px;
    padding: 0 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: var(--mf-surface);
    border-top: 1px solid var(--mf-border);
    color: var(--mf-muted);
    font-size: 11.5px;
    user-select: none;
    flex-shrink: 0;
  }

  .status-left,
  .status-right {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .status-badge {
    font-weight: 600;
    color: var(--mf-text);
  }

  .status-note {
    color: var(--mf-accent);
  }

  .sep {
    opacity: 0.45;
  }

  .eol {
    font-family: var(--mf-mono);
    font-size: 11px;
  }
</style>
