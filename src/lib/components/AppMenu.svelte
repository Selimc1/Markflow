<script lang="ts">
  import type { Translations } from "../i18n";

  interface Props {
    t: Translations;
    recent: string[];
    canReopen: boolean;
    onOpenRecent: (path: string) => void;
    onClearRecent: () => void;
    onReopen: () => void;
    onSaveAs: () => void;
    onPrint: () => void;
    onExport: () => void;
    onReplace: () => void;
    onFullscreen: () => void;
  }

  let props: Props = $props();
  let t = $derived(props.t);
  let open = $state(false);
  let rootEl = $state<HTMLElement | undefined>(undefined);

  const fileName = (path: string) => path.split(/[\\/]/).pop() ?? path;
  const folder = (path: string) => path.slice(0, path.length - fileName(path).length - 1);

  function run(action: () => void) {
    open = false;
    action();
  }
</script>

<svelte:window
  onmousedown={(e) => {
    if (open && !rootEl?.contains(e.target as Node)) open = false;
  }}
  onkeydown={(e) => {
    if (open && e.key === "Escape") open = false;
  }}
/>

<div class="menu-root" bind:this={rootEl}>
  <button
    class="trigger"
    class:active={open}
    title={t.menu}
    aria-label={t.menu}
    aria-expanded={open}
    onclick={() => (open = !open)}
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
      <path d="M6 10l6 5 6-5" />
    </svg>
  </button>

  {#if open}
    <div class="menu" role="menu">
      {#if props.recent.length > 0}
        <div class="heading">{t.recentFiles}</div>
        <div class="recent">
          {#each props.recent as path (path)}
            <button role="menuitem" title={path} onclick={() => run(() => props.onOpenRecent(path))}>
              <span class="name">{fileName(path)}</span>
              <span class="folder">{folder(path)}</span>
            </button>
          {/each}
        </div>
        <button role="menuitem" class="subtle" onclick={() => run(props.onClearRecent)}>
          {t.clearRecent}
        </button>
        <hr />
      {/if}
      <button role="menuitem" onclick={() => run(props.onSaveAs)}>
        <span>{t.saveAs}</span><kbd>Ctrl+Shift+S</kbd>
      </button>
      <button role="menuitem" onclick={() => run(props.onPrint)}>
        <span>{t.print}</span><kbd>Ctrl+P</kbd>
      </button>
      <button role="menuitem" onclick={() => run(props.onExport)}><span>{t.exportHtml}</span></button>
      <hr />
      <button role="menuitem" onclick={() => run(props.onReplace)}>
        <span>{t.findReplace}</span><kbd>Ctrl+H</kbd>
      </button>
      <button role="menuitem" disabled={!props.canReopen} onclick={() => run(props.onReopen)}>
        <span>{t.reopenTab}</span><kbd>Ctrl+Shift+T</kbd>
      </button>
      <button role="menuitem" onclick={() => run(props.onFullscreen)}>
        <span>{t.fullscreen}</span><kbd>F11</kbd>
      </button>
    </div>
  {/if}
</div>

<style>
  .menu-root {
    position: relative;
  }

  .trigger {
    width: 24px;
    height: 28px;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: var(--mf-muted);
    cursor: pointer;
  }

  .trigger svg {
    width: 13px;
    height: 13px;
  }

  .trigger:hover,
  .trigger.active {
    background: var(--mf-hover);
    color: var(--mf-text);
  }

  .menu {
    position: absolute;
    top: 36px;
    left: 0;
    z-index: 60;
    width: 310px;
    max-height: calc(100vh - 70px);
    overflow-y: auto;
    padding: 6px;
    background: var(--mf-surface);
    border: 1px solid var(--mf-border);
    border-radius: 11px;
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.32);
  }

  .menu button {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding: 7px 10px;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: var(--mf-text);
    font: inherit;
    font-size: 13px;
    text-align: left;
    cursor: pointer;
  }

  .menu button:hover:not(:disabled) {
    background: var(--mf-hover);
  }

  .menu button:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .heading {
    padding: 5px 10px 4px;
    font-size: 11.5px;
    font-weight: 600;
    color: var(--mf-muted);
  }

  .recent {
    max-height: 236px;
    overflow-y: auto;
  }

  .name {
    flex-shrink: 0;
    max-width: 170px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .folder {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    direction: rtl;
    font-size: 11.5px;
    color: var(--mf-muted);
  }

  .menu .subtle {
    font-size: 12px;
    color: var(--mf-muted);
  }

  kbd {
    font-family: var(--mf-sans);
    font-size: 11.5px;
    color: var(--mf-muted);
    white-space: nowrap;
  }

  hr {
    margin: 6px 4px;
    border: none;
    border-top: 1px solid var(--mf-border);
  }
</style>
