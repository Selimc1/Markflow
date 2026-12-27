<script lang="ts">
  import type { Translations } from "../i18n";
  import type { DocumentTab } from "../types";

  interface Props {
    tabs: DocumentTab[];
    activeTabId: string;
    t: Translations;
    onSelect: (id: string) => void;
    onClose: (id: string) => void;
    onNewTab: () => void;
  }

  let { tabs, activeTabId, t, onSelect, onClose, onNewTab }: Props = $props();

  let scrollEl = $state<HTMLElement | undefined>(undefined);

  // Keep the active tab in view when there are more tabs than fit.
  $effect(() => {
    void activeTabId;
    void tabs.length;
    scrollEl?.querySelector(".tab-item.active")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  });

  function handleWheel(event: WheelEvent) {
    if (!scrollEl || event.deltaY === 0) return;
    scrollEl.scrollLeft += event.deltaY;
  }

  function handleMouseDown(event: MouseEvent, id: string) {
    if (event.button === 1) {
      event.preventDefault();
      onClose(id);
    }
  }
</script>

<nav class="tabbar" aria-label="Open documents">
  <div class="tabs-scroll" role="tablist" bind:this={scrollEl} onwheel={handleWheel}>
    {#each tabs as tab (tab.id)}
      {@const dirty = tab.content !== tab.savedContent}
      <div
        class="tab-item"
        class:active={tab.id === activeTabId}
        role="tab"
        tabindex="0"
        aria-selected={tab.id === activeTabId}
        title={tab.path ?? tab.name}
        onclick={() => onSelect(tab.id)}
        onmousedown={(e) => handleMouseDown(e, tab.id)}
        onkeydown={(e) => {
          // Keys on the close button belong to the button.
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect(tab.id);
          }
        }}
      >
        <span class="tab-title">{tab.name}</span>
        {#if dirty}
          <span class="tab-dirty" title={t.unsavedChanges}></span>
        {/if}
        <button
          class="tab-close"
          title={t.closeTab}
          aria-label={t.closeTab}
          onclick={(e) => {
            e.stopPropagation();
            onClose(tab.id);
          }}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18 6L6 18M6 6l12 12" stroke-linecap="round" />
          </svg>
        </button>
      </div>
    {/each}
  </div>

  <button class="new-tab-btn" onclick={onNewTab} title={t.newTab} aria-label={t.newTab}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M12 5v14M5 12h14" stroke-linecap="round" />
    </svg>
  </button>
</nav>

<style>
  .tabbar {
    height: 34px;
    display: flex;
    align-items: stretch;
    background: var(--mf-surface-subtle);
    border-bottom: 1px solid var(--mf-border);
    padding: 0 8px;
    gap: 4px;
    user-select: none;
    flex-shrink: 0;
  }

  .tabs-scroll {
    display: flex;
    align-items: flex-end;
    gap: 4px;
    overflow-x: auto;
    flex: 1;
    min-width: 0;
    padding-top: 4px;
    scrollbar-width: none;
  }

  .tabs-scroll::-webkit-scrollbar {
    display: none;
  }

  .tab-item {
    height: 30px;
    max-width: 210px;
    min-width: 96px;
    flex-shrink: 0;
    padding: 0 8px 0 11px;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border-radius: 8px 8px 0 0;
    border: 1px solid transparent;
    border-bottom: none;
    background: transparent;
    color: var(--mf-muted);
    font-size: 12.5px;
    font-weight: 500;
    cursor: pointer;
    flex-shrink: 0;
    transition: background 120ms ease, color 120ms ease;
  }

  .tab-item:hover {
    background: var(--mf-hover);
    color: var(--mf-text);
  }

  .tab-item.active {
    background: var(--mf-bg);
    color: var(--mf-text);
    border-color: var(--mf-border);
    position: relative;
  }

  .tab-title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex: 1;
  }

  .tab-dirty {
    width: 6px;
    height: 6px;
    border-radius: 999px;
    background: var(--mf-accent);
    flex-shrink: 0;
  }

  .tab-close {
    width: 18px;
    height: 18px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 5px;
    background: transparent;
    color: inherit;
    opacity: 0.6;
    cursor: pointer;
    padding: 0;
    flex-shrink: 0;
  }

  .tab-close svg {
    width: 12px;
    height: 12px;
  }

  .tab-close:hover {
    opacity: 1;
    background: var(--mf-hover);
  }

  .new-tab-btn {
    width: 26px;
    height: 26px;
    align-self: center;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 6px;
    background: transparent;
    color: var(--mf-muted);
    cursor: pointer;
    flex-shrink: 0;
  }

  .new-tab-btn svg {
    width: 14px;
    height: 14px;
  }

  .new-tab-btn:hover {
    background: var(--mf-hover);
    color: var(--mf-text);
  }
</style>
