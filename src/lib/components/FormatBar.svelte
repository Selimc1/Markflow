<script lang="ts">
  import type { FormatCommand } from "../editor/formatCommands";
  import type { Translations } from "../i18n";

  interface Props {
    t: Translations;
    onCommand: (command: FormatCommand) => void;
  }

  let { t, onCommand }: Props = $props();

  // Each group is separated by a thin line. Icons are plain 24x24 stroke paths.
  let groups = $derived<{ id: FormatCommand; label: string; path: string }[][]>([
    [
      { id: "heading", label: t.fmtHeading, path: "M6 5v14M18 5v14M6 12h12" },
      { id: "bold", label: t.fmtBold, path: "M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" },
      { id: "italic", label: t.fmtItalic, path: "M10 5h8M6 19h8M14 5l-4 14" },
      { id: "strike", label: t.fmtStrike, path: "M4 12h16M17 7.5C16.500 5.800 14.500 5 12 5c-3 0-5 1.300-5 3.400M7 16c.4 2 2.400 3 5 3 3 0 5-1.300 5-3.400" },
      { id: "code", label: t.fmtCode, path: "M9 7l-5 5 5 5M15 7l5 5-5 5" },
    ],
    [
      { id: "link", label: t.fmtLink, path: "M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1" },
      { id: "image", label: t.fmtImage, path: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM4 16l4.500-4.500 4 4L15 13l5 5M15.500 8.500v.01" },
    ],
    [
      { id: "bullet", label: t.fmtBullet, path: "M9 6h11M9 12h11M9 18h11M4.500 6v.01M4.500 12v.01M4.500 18v.01" },
      { id: "number", label: t.fmtNumber, path: "M10 6h10M10 12h10M10 18h10M4 4.500l1.500-.8V9M3.800 14.200c.3-1.300 2.700-1.300 2.700.2 0 1.200-2.700 1.800-2.700 3.600h2.900" },
      { id: "task", label: t.fmtTask, path: "M4 6l1.500 1.500L8 5M4 16.500L5.500 18 8 15.500M12 6.500h8M12 17h8" },
      { id: "quote", label: t.fmtQuote, path: "M5 5v14M10 8h10M10 12h10M10 16h6" },
    ],
    [
      { id: "codeblock", label: t.fmtCodeBlock, path: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM10 9l-3 3 3 3M14 9l3 3-3 3" },
      { id: "table", label: t.fmtTable, path: "M5 5h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M12 5v14M4 14.500h16" },
      { id: "rule", label: t.fmtRule, path: "M4 12h16" },
    ],
  ]);
</script>

<div class="formatbar" role="toolbar" aria-label={t.fmtBar}>
  {#each groups as group, i}
    {#if i > 0}<span class="divider"></span>{/if}
    {#each group as item (item.id)}
      <!-- mousedown keeps the editor's selection and focus -->
      <button
        title={item.label}
        aria-label={item.label}
        onmousedown={(e) => e.preventDefault()}
        onclick={() => onCommand(item.id)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d={item.path} />
        </svg>
      </button>
    {/each}
  {/each}
</div>

<style>
  .formatbar {
    height: 36px;
    padding: 0 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
    background: var(--mf-bg);
    border-bottom: 1px solid var(--mf-border-subtle);
    flex-shrink: 0;
    overflow: hidden;
    user-select: none;
  }

  button {
    width: 30px;
    height: 27px;
    display: grid;
    place-items: center;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: var(--mf-muted);
    cursor: pointer;
  }

  button:hover {
    background: var(--mf-hover);
    color: var(--mf-text);
  }

  svg {
    width: 16px;
    height: 16px;
  }

  .divider {
    width: 1px;
    height: 16px;
    margin: 0 6px;
    background: var(--mf-border);
  }

  @media (max-width: 700px) {
    .divider {
      margin: 0 2px;
    }
  }
</style>
