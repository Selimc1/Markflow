<script lang="ts">
  import { dialogs } from "../dialogs.svelte";
  import type { Translations } from "../i18n";
  import { onDestroy, onMount } from "svelte";
  import {
    checkForAppUpdate,
    getAppVersion,
    setDefaultMarkdownApp,
    type AvailableUpdate,
  } from "../tauriApi";
  import type { AppSettings, Language, ThemeMode, ViewMode } from "../types";

  interface Props {
    settings: AppSettings;
    t: Translations;
    onUpdate: (next: AppSettings) => void;
    onClose: () => void;
    /** Offers to save open changes; false means the user cancelled. */
    confirmUnsaved: () => Promise<boolean>;
  }

  let { settings, t, onUpdate, onClose, confirmUnsaved }: Props = $props();
  let defaultAppStatus = $state<string>("");
  let settingDefaultApp = $state<boolean>(false);
  let appVersion = $state<string>("");
  let updateStatus = $state<string>("");
  let updateBusy = $state<boolean>(false);
  let pendingUpdate = $state<AvailableUpdate | null>(null);
  let installing = false;

  onMount(() => {
    getAppVersion().then((v) => (appVersion = v)).catch(() => {});
  });

  onDestroy(() => {
    if (pendingUpdate && !installing) pendingUpdate.close().catch(() => {});
  });

  // While an update is being checked or downloaded the dialog stays open, so the
  // user always sees the progress or the error before Markflow restarts.
  function requestClose() {
    if (updateBusy) return;
    onClose();
  }

  async function handleCheckUpdates() {
    updateBusy = true;
    if (pendingUpdate) {
      pendingUpdate.close().catch(() => {});
    }
    pendingUpdate = null;
    updateStatus = t.updateChecking;
    try {
      const update = await checkForAppUpdate();
      pendingUpdate = update;
      updateStatus = update ? t.updateAvailable.replace("{version}", update.version) : t.updateNone;
    } catch (err) {
      updateStatus = `${t.updateFailed}: ${String(err)}`;
    } finally {
      updateBusy = false;
    }
  }

  async function handleInstallUpdate() {
    const update = pendingUpdate;
    if (!update || updateBusy) return;
    // Busy before the confirm: no double install and no closing (which would
    // release the update handle) while the dialog is open.
    updateBusy = true;
    if (!(await confirmUnsaved())) {
      updateBusy = false;
      return;
    }
    installing = true;
    updateStatus = t.updateDownloading;
    try {
      await update.install((done, total) => {
        updateStatus = total
          ? `${t.updateDownloading} ${Math.min(100, Math.round((done / total) * 100))}%`
          : t.updateDownloading;
      });
    } catch (err) {
      updateStatus = `${t.updateInstallFailed}: ${String(err)}`;
      installing = false;
      updateBusy = false;
    }
  }

  async function handleSetDefaultApp() {
    settingDefaultApp = true;
    defaultAppStatus = "";
    try {
      const platform = await setDefaultMarkdownApp();
      if (platform === "windows") {
        defaultAppStatus = t.defaultAppWinMsg;
      } else if (platform === "linux") {
        defaultAppStatus = t.defaultAppLinuxMsg;
      } else if (platform === "macos") {
        defaultAppStatus = t.defaultAppMacMsg;
      }
    } catch (err) {
      defaultAppStatus = String(err);
    } finally {
      settingDefaultApp = false;
    }
  }

  function updateField<K extends keyof AppSettings>(key: K, value: AppSettings[K]) {
    onUpdate({ ...settings, [key]: value });
  }

  function handleBackdropClick(event: MouseEvent) {
    if (event.target === event.currentTarget) {
      requestClose();
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (dialogs.current) return;
    const toggleKey = (event.ctrlKey || event.metaKey) && !event.altKey && event.key === ",";
    if (event.key === "Escape" || toggleKey) {
      requestClose();
    }
  }

  let viewModes = $derived<{ id: ViewMode; label: string; desc: string }[]>([
    { id: "live", label: t.modeLiveFull, desc: t.modeLiveDesc },
    { id: "split", label: t.modeSplitFull, desc: t.modeSplitDesc },
    { id: "source", label: t.modeSourceFull, desc: t.modeSourceDesc },
  ]);

  let themes = $derived<{ id: ThemeMode; label: string }[]>([
    { id: "dark", label: t.themeDark },
    { id: "light", label: t.themeLight },
    { id: "system", label: t.themeSystem },
  ]);

  let extraToggles = $derived<
    { key: "restoreSession" | "showToolbar" | "spellCheck"; label: string; desc: string }[]
  >([
    { key: "restoreSession", label: t.restoreSession, desc: t.restoreSessionDesc },
    { key: "showToolbar", label: t.showToolbar, desc: t.showToolbarDesc },
    { key: "spellCheck", label: t.spellCheck, desc: t.spellCheckDesc },
  ]);

  const languages: { id: Language; label: string }[] = [
    { id: "en", label: "English" },
    { id: "tr", label: "Türkçe" },
  ];
</script>

<svelte:window onkeydown={handleKeydown} />

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="modal-backdrop" onclick={handleBackdropClick}>
  <div class="modal" role="dialog" aria-modal="true" aria-label={t.settings}>
    <div class="modal-header">
      <h2>{t.settings.replace(/\s*\(.*\)/, "")}</h2>
      <button class="close-btn" onclick={requestClose} disabled={updateBusy} aria-label={t.close}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 6L6 18M6 6l12 12" stroke-linecap="round" />
        </svg>
      </button>
    </div>

    <div class="modal-body">
      <section class="setting-group">
        <span class="setting-label">{t.editorViewMode}</span>
        <div class="card-grid">
          {#each viewModes as mode}
            <button
              class="choice-card"
              class:selected={settings.viewMode === mode.id}
              onclick={() => updateField("viewMode", mode.id)}
            >
              <strong>{mode.label}</strong>
              <span>{mode.desc}</span>
            </button>
          {/each}
        </div>
      </section>

      <section class="setting-group">
        <span class="setting-label">{t.appearance}</span>
        <div class="pill-row">
          {#each themes as item}
            <button
              class="pill-btn"
              class:selected={settings.theme === item.id}
              onclick={() => updateField("theme", item.id)}
            >
              {item.label}
            </button>
          {/each}
        </div>
      </section>

      <section class="setting-group">
        <span class="setting-label">{t.language}</span>
        <div class="pill-row two-col">
          {#each languages as lang}
            <button
              class="pill-btn"
              class:selected={settings.language === lang.id}
              onclick={() => updateField("language", lang.id)}
            >
              {lang.label}
            </button>
          {/each}
        </div>
      </section>

      <section class="setting-group">
        <div class="slider-row">
          <label for="font-size">{t.fontSize}</label>
          <span class="value-chip">{settings.fontSize}px</span>
        </div>
        <input
          id="font-size"
          type="range"
          min="13"
          max="24"
          step="1"
          value={settings.fontSize}
          oninput={(e) => updateField("fontSize", Number(e.currentTarget.value))}
        />
      </section>

      <section class="setting-group">
        <div class="slider-row">
          <label for="max-width">{t.readingWidth}</label>
          <span class="value-chip">
            {settings.maxLineWidth === 0 ? t.fullWidth : `${settings.maxLineWidth}px`}
          </span>
        </div>
        <input
          id="max-width"
          type="range"
          min="640"
          max="1200"
          step="20"
          value={settings.maxLineWidth || 1200}
          oninput={(e) => {
            const val = Number(e.currentTarget.value);
            updateField("maxLineWidth", val >= 1200 ? 0 : val);
          }}
        />
      </section>

      <section class="setting-group toggles">
        <label class="toggle-row">
          <div>
            <strong>{t.showLineNumbers}</strong>
            <span>{t.showLineNumbersDesc}</span>
          </div>
          <input
            type="checkbox"
            checked={settings.lineNumbers}
            onchange={(e) => updateField("lineNumbers", e.currentTarget.checked)}
          />
        </label>

        <label class="toggle-row">
          <div>
            <strong>{t.showStatusBar}</strong>
            <span>{t.showStatusBarDesc}</span>
          </div>
          <input
            type="checkbox"
            checked={settings.showStatusBar}
            onchange={(e) => updateField("showStatusBar", e.currentTarget.checked)}
          />
        </label>

        <label class="toggle-row">
          <div>
            <strong>{t.autoSave}</strong>
            <span>{t.autoSaveDesc}</span>
          </div>
          <input
            type="checkbox"
            checked={settings.autoSave}
            onchange={(e) => updateField("autoSave", e.currentTarget.checked)}
          />
        </label>

        {#each extraToggles as item (item.key)}
          <label class="toggle-row">
            <div>
              <strong>{item.label}</strong>
              <span>{item.desc}</span>
            </div>
            <input
              type="checkbox"
              checked={settings[item.key]}
              onchange={(e) => updateField(item.key, e.currentTarget.checked)}
            />
          </label>
        {/each}
      </section>

      <section class="setting-group assoc-group">
        <span class="setting-label">{t.updates}</span>
        <div class="assoc-row">
          <span class="assoc-desc">{t.currentVersion}: {appVersion || "…"}</span>
          {#if pendingUpdate}
            <button class="action-btn" disabled={updateBusy} onclick={handleInstallUpdate}>
              {t.updateInstallBtn}
            </button>
          {:else}
            <button class="action-btn" disabled={updateBusy} onclick={handleCheckUpdates}>
              {t.checkUpdatesBtn}
            </button>
          {/if}
        </div>
        {#if updateStatus}
          <p class="assoc-status">{updateStatus}</p>
        {/if}
        <label class="toggle-row">
          <div>
            <strong>{t.checkUpdatesOnStartup}</strong>
            <span>{t.checkUpdatesOnStartupDesc}</span>
          </div>
          <input
            type="checkbox"
            checked={settings.checkUpdatesOnStartup}
            onchange={(e) => updateField("checkUpdatesOnStartup", e.currentTarget.checked)}
          />
        </label>
      </section>

      <section class="setting-group assoc-group">
        <span class="setting-label">{t.fileAssociation}</span>
        <div class="assoc-row">
          <span class="assoc-desc">{t.setDefaultAppDesc}</span>
          <button
            class="action-btn"
            disabled={settingDefaultApp}
            onclick={handleSetDefaultApp}
          >
            {t.setDefaultAppBtn}
          </button>
        </div>
        {#if defaultAppStatus}
          <p class="assoc-status">{defaultAppStatus}</p>
        {/if}
      </section>
    </div>
  </div>
</div>

<style>
  .modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.48);
    backdrop-filter: blur(4px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 100;
    padding: 20px;
  }

  .modal {
    width: 100%;
    max-width: 520px;
    max-height: 86vh;
    background: var(--mf-surface);
    border: 1px solid var(--mf-border);
    border-radius: 14px;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    border-bottom: 1px solid var(--mf-border);
  }

  .modal-header h2 {
    margin: 0;
    font-size: 16px;
    font-weight: 600;
    color: var(--mf-text);
  }

  .close-btn {
    width: 30px;
    height: 30px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: var(--mf-muted);
    cursor: pointer;
  }

  .close-btn svg {
    width: 16px;
    height: 16px;
  }

  .close-btn:hover {
    background: var(--mf-hover);
    color: var(--mf-text);
  }

  .modal-body {
    padding: 18px 20px 22px;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .setting-group {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .setting-label,
  .slider-row label {
    font-size: 12px;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    color: var(--mf-muted);
  }

  .card-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }

  .choice-card {
    text-align: left;
    padding: 10px 11px;
    border-radius: 10px;
    border: 1px solid var(--mf-border);
    background: var(--mf-bg);
    color: var(--mf-text);
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 4px;
    transition: border-color 140ms ease, background 140ms ease;
  }

  .choice-card strong {
    font-size: 13px;
    font-weight: 600;
  }

  .choice-card span {
    font-size: 11.5px;
    line-height: 1.35;
    color: var(--mf-muted);
  }

  .choice-card.selected {
    border-color: var(--mf-accent);
    background: var(--mf-accent-soft);
  }

  .pill-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }

  .pill-row.two-col {
    grid-template-columns: repeat(2, 1fr);
  }

  .pill-btn {
    height: 34px;
    border-radius: 9px;
    border: 1px solid var(--mf-border);
    background: var(--mf-bg);
    color: var(--mf-text);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
  }

  .pill-btn.selected {
    border-color: var(--mf-accent);
    background: var(--mf-accent-soft);
    color: var(--mf-accent);
  }

  .slider-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .value-chip {
    font-family: var(--mf-mono);
    font-size: 12px;
    color: var(--mf-text);
    background: var(--mf-surface-subtle);
    padding: 2px 8px;
    border-radius: 6px;
    border: 1px solid var(--mf-border-subtle);
  }

  input[type="range"] {
    width: 100%;
    accent-color: var(--mf-accent);
    cursor: pointer;
  }

  .toggles {
    gap: 12px;
    padding-top: 4px;
  }

  .toggle-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    cursor: pointer;
  }

  .toggle-row strong {
    display: block;
    font-size: 13.5px;
    font-weight: 500;
    color: var(--mf-text);
  }

  .toggle-row span {
    font-size: 12px;
    color: var(--mf-muted);
  }

  .toggle-row input[type="checkbox"] {
    width: 18px;
    height: 18px;
    accent-color: var(--mf-accent);
    cursor: pointer;
  }

  .assoc-group {
    padding-top: 12px;
    border-top: 1px solid var(--mf-border-subtle);
  }

  .assoc-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .assoc-desc {
    font-size: 12px;
    color: var(--mf-muted);
    line-height: 1.4;
  }

  .action-btn {
    padding: 8px 14px;
    border-radius: 9px;
    border: 1px solid var(--mf-accent);
    background: var(--mf-accent-soft);
    color: var(--mf-accent);
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    flex-shrink: 0;
    transition: background 140ms ease, color 140ms ease;
  }

  .action-btn:hover:not(:disabled) {
    background: var(--mf-accent);
    color: #ffffff;
  }

  .action-btn:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  .assoc-status {
    margin: 4px 0 0;
    font-size: 12px;
    color: var(--mf-accent);
    line-height: 1.4;
  }
</style>
