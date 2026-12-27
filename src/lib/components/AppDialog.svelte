<script lang="ts">
  import { EditorView } from "@codemirror/view";
  import { tick } from "svelte";
  import { answerDialog, dialogs } from "../dialogs.svelte";

  let dialogEl = $state<HTMLDialogElement | undefined>(undefined);
  let current = $derived(dialogs.current);

  // The browser's own <dialog> gives the focus trap and Esc handling for free.
  $effect(() => {
    if (!current || !dialogEl) return;
    const el = dialogEl;
    const previous = document.activeElement as HTMLElement | null;
    if (!el.open) el.showModal();
    tick().then(() => el.querySelector<HTMLElement>("[data-primary]")?.focus());
    return () => tick().then(() => restoreFocus(previous));
  });

  function restoreFocus(target: HTMLElement | null) {
    if (dialogs.current || !target?.isConnected) return;
    // Focusing the editor's element directly would move its cursor to the
    // start of the document; the view puts its own selection back.
    const view = target.closest(".cm-content") ? EditorView.findFromDOM(target) : null;
    if (view) view.focus();
    else target.focus({ preventScroll: true });
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const buttons = [...(dialogEl?.querySelectorAll("button") ?? [])];
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    const next = index + (event.key === "ArrowRight" ? 1 : -1);
    buttons[(next + buttons.length) % buttons.length]?.focus();
  }
</script>

{#if current}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <dialog
    bind:this={dialogEl}
    class="dialog tone-{current.tone ?? 'info'}"
    aria-labelledby="mf-dialog-title"
    aria-describedby="mf-dialog-text"
    oncancel={(e) => {
      e.preventDefault();
      if (current) answerDialog(current.cancelId);
    }}
    onclick={(e) => {
      if (e.target === dialogEl && current) answerDialog(current.cancelId);
    }}
    onkeydown={handleKeydown}
  >
    <div class="card">
      <div class="body">
        <span class="icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            {#if current.tone === "error"}
              <circle cx="12" cy="12" r="9" /><path d="M15 9l-6 6M9 9l6 6" />
            {:else if current.tone === "warning"}
              <path d="M12 3.5L2.5 20h19L12 3.5z" /><path d="M12 10v4.5M12 17.3v.01" />
            {:else}
              <circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.01" />
            {/if}
          </svg>
        </span>
        <div class="text">
          <h2 id="mf-dialog-title">{current.title}</h2>
          <p id="mf-dialog-text">{current.message}</p>
          {#if current.detail}<p class="detail">{current.detail}</p>{/if}
        </div>
      </div>
      <div class="actions">
        {#each current.buttons as button (button.id)}
          <button
            class={button.kind ?? "plain"}
            data-primary={button.kind === "primary" ? "" : undefined}
            onclick={() => answerDialog(button.id)}
          >
            {button.label}
          </button>
        {/each}
      </div>
    </div>
  </dialog>
{/if}

<style>
  .dialog {
    width: min(440px, calc(100vw - 32px));
    padding: 0;
    border: none;
    background: transparent;
    color: var(--mf-text);
    animation: rise 130ms ease-out;
  }

  .dialog::backdrop {
    background: rgba(0, 0, 0, 0.5);
    animation: fade 130ms ease-out;
  }

  .card {
    background: var(--mf-surface);
    border: 1px solid var(--mf-border);
    border-radius: 14px;
    box-shadow: 0 20px 48px rgba(0, 0, 0, 0.35);
    overflow: hidden;
  }

  .body {
    display: flex;
    gap: 14px;
    padding: 22px 22px 20px;
  }

  .icon {
    --tone: var(--mf-accent);
    flex-shrink: 0;
    width: 38px;
    height: 38px;
    display: grid;
    place-items: center;
    border-radius: 11px;
    color: var(--tone);
    background: color-mix(in srgb, var(--tone) 14%, transparent);
  }

  .tone-warning .icon {
    --tone: #f0a732;
  }

  .tone-error .icon {
    --tone: #f0616d;
  }

  .icon svg {
    width: 20px;
    height: 20px;
  }

  .text {
    min-width: 0;
  }

  h2 {
    margin: 1px 0 6px;
    font-size: 15.5px;
    font-weight: 600;
    color: var(--mf-heading);
  }

  p {
    margin: 0;
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--mf-muted);
    white-space: pre-line;
    overflow-wrap: anywhere;
  }

  .detail {
    margin-top: 10px;
    max-height: 120px;
    overflow-y: auto;
    padding: 8px 10px;
    border-radius: 8px;
    background: var(--mf-bg);
    border: 1px solid var(--mf-border-subtle);
    font-size: 12.5px;
    color: var(--mf-text);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 8px;
    padding: 13px 18px;
    background: var(--mf-surface-subtle);
    border-top: 1px solid var(--mf-border-subtle);
  }

  button {
    min-width: 84px;
    height: 34px;
    padding: 0 15px;
    border-radius: 9px;
    border: 1px solid var(--mf-border);
    background: var(--mf-surface);
    color: var(--mf-text);
    font: inherit;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
  }

  button:hover {
    background: var(--mf-hover);
  }

  button:focus-visible {
    outline: 2px solid var(--mf-accent);
    outline-offset: 2px;
  }

  button.primary {
    border-color: transparent;
    background: #5b5fe8;
    color: #ffffff;
  }

  button.primary:hover {
    background: #4d50d6;
  }

  button.danger {
    color: #e5484d;
  }

  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(6px) scale(0.985);
    }
  }

  @keyframes fade {
    from {
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .dialog,
    .dialog::backdrop {
      animation: none;
    }
  }
</style>
