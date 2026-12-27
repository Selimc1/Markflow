import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open, save } from "@tauri-apps/plugin-dialog";
import { DEFAULT_SETTINGS, type AppSettings, type Language, type LineEnding, type MarkdownFile } from "./types";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

/** Follows the system on the first start; an explicit choice is kept. */
function withLanguage(settings: AppSettings): AppSettings {
  if (settings.language === "en" || settings.language === "tr") return settings;
  return { ...settings, language: navigator.language.toLowerCase().startsWith("tr") ? "tr" : "en" };
}

export async function loadSettings(): Promise<AppSettings> {
  const unset = { ...DEFAULT_SETTINGS, language: "" as Language };
  try {
    const loaded: Partial<AppSettings> = isTauriRuntime()
      ? await invoke<AppSettings>("load_settings")
      : JSON.parse(localStorage.getItem("markflow.settings") ?? "{}");
    return withLanguage({ ...unset, ...loaded });
  } catch {
    return withLanguage(unset);
  }
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  if (!isTauriRuntime()) {
    localStorage.setItem("markflow.settings", JSON.stringify(settings));
    return;
  }

  await invoke("save_settings", { settings });
}

export async function getInitialFiles(): Promise<string[]> {
  if (!isTauriRuntime()) return [];
  try {
    return await invoke<string[]>("get_initial_files");
  } catch {
    return [];
  }
}

export async function readMarkdownFile(path: string): Promise<MarkdownFile> {
  return await invoke<MarkdownFile>("read_markdown_file", { path });
}

export async function writeMarkdownFile(
  path: string,
  content: string,
  lineEnding: LineEnding,
  hasBom: boolean
): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return await invoke<string | null>("write_markdown_file", {
    path,
    content,
    lineEnding,
    hasBom,
  });
}

export async function resolveRelativePath(
  baseFile: string,
  relPath: string
): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await invoke<string | null>("resolve_relative_path", {
      baseFile,
      relPath,
    });
  } catch {
    return null;
  }
}

/**
 * Synchronously resolves a relative or local image path against the current
 * Markdown file's directory into a Tauri asset:// URL.
 */
export function resolveImageSrc(rawSrc: string, baseFilePath: string | null): string {
  const trimmed = rawSrc.trim();
  if (!trimmed) return trimmed;
  if (/^(https?:|data:|blob:|asset:)/i.test(trimmed)) {
    return trimmed;
  }
  if (!isTauriRuntime()) return trimmed;

  // Strip query/hash fragments (?v=2, #dark) before resolving a local filesystem path
  const withoutQueryHash = trimmed.split(/[?#]/)[0];
  // Markdown URLs are percent-encoded (My%20Image.png); convertFileSrc encodes
  // again, so decode first or the path is requested as My%2520Image.png.
  let localPath = withoutQueryHash;
  try {
    localPath = decodeURIComponent(withoutQueryHash);
  } catch {
    // keep the raw form
  }
  localPath = localPath.replace(/\\/g, "/");

  // Absolute local path (Windows C:/..., UNC //server/share, POSIX /...)
  if (/^[a-zA-Z]:\//.test(localPath) || localPath.startsWith("/")) {
    return convertFileSrc(localPath);
  }

  if (!baseFilePath) return trimmed;

  const normalizedBase = baseFilePath.replace(/\\/g, "/");
  const lastSlash = normalizedBase.lastIndexOf("/");
  if (lastSlash === -1) return trimmed;

  // Root that `..` may never climb above: "C:", "//server/share" or "" (POSIX).
  const baseDir = normalizedBase.slice(0, lastSlash);
  let root = "";
  let rest = baseDir;
  const unc = /^\/\/[^/]+\/[^/]+/.exec(baseDir);
  const drive = /^[a-zA-Z]:/.exec(baseDir);
  if (unc) {
    root = unc[0];
    rest = baseDir.slice(root.length);
  } else if (drive) {
    root = drive[0];
    rest = baseDir.slice(root.length);
  }

  const stack: string[] = [];
  for (const part of `${rest}/${localPath}`.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      stack.pop();
      continue;
    }
    stack.push(part);
  }

  const resolvedPath = `${root}/${stack.join("/")}`;
  return convertFileSrc(resolvedPath);
}

export async function openExternalUrl(url: string): Promise<void> {
  if (!isTauriRuntime()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  await invoke("open_external_url", { url });
}

export async function setWindowTitle(title: string): Promise<void> {
  document.title = title;
  if (!isTauriRuntime()) return;
  try {
    await getCurrentWindow().setTitle(title);
  } catch {
    // Ignore if title permission is unavailable
  }
}

export async function setDefaultMarkdownApp(): Promise<"windows" | "linux" | "macos" | "browser"> {
  if (!isTauriRuntime()) return "browser";
  const result = await invoke<string>("set_default_markdown_app");
  if (result === "windows" || result === "linux" || result === "macos") {
    return result;
  }
  return "windows";
}

/** Current version of a file on disk, or null when it is missing. */
export async function fileStamp(path: string): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  try {
    return await invoke<string | null>("file_stamp", { path });
  } catch {
    return null;
  }
}

export async function savePastedImage(docPath: string, name: string, data: Blob): Promise<string> {
  const bytes = Array.from(new Uint8Array(await data.arrayBuffer()));
  return await invoke<string>("save_pasted_image", { docPath, name, bytes });
}

export async function toggleFullscreen(): Promise<void> {
  if (!isTauriRuntime()) return;
  const appWindow = getCurrentWindow();
  await appWindow.setFullscreen(!(await appWindow.isFullscreen()));
}

export async function openMarkdownDialog(): Promise<string[]> {
  if (!isTauriRuntime()) return [];
  const selected = await open({
    multiple: true,
    filters: [{ name: "Markdown", extensions: ["md", "markdown", "mdown", "mkd", "txt"] }],
  });
  return selected ?? [];
}

export async function saveFileDialog(
  defaultPath: string,
  filter = { name: "Markdown", extensions: ["md", "markdown", "txt"] }
): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  return (await save({ defaultPath, filters: [filter] })) ?? null;
}

export async function subscribeFileDrop(
  onHoverChange: (hovering: boolean) => void,
  onDropPaths: (paths: string[]) => void
): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};

  const webview = getCurrentWebview();
  return await webview.onDragDropEvent((event) => {
    if (event.payload.type === "over" || event.payload.type === "enter") {
      onHoverChange(true);
    } else if (event.payload.type === "leave") {
      onHoverChange(false);
    } else if (event.payload.type === "drop") {
      onHoverChange(false);
      if (event.payload.paths.length > 0) {
        onDropPaths(event.payload.paths);
      }
    }
  });
}

export async function subscribeOpenFilePaths(
  onPaths: (paths: string[]) => void
): Promise<() => void> {
  if (!isTauriRuntime()) return () => {};

  return await listen<string[]>("open-file-paths", (event) => {
    if (Array.isArray(event.payload) && event.payload.length > 0) {
      onPaths(event.payload);
    }
  });
}

export async function subscribeWindowCloseRequested(
  checkHasUnsaved: () => boolean,
  confirmClose: () => Promise<boolean>
): Promise<() => void> {
  if (!isTauriRuntime()) {
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (checkHasUnsaved()) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }

  const appWindow = getCurrentWindow();
  let closingConfirmed = false;
  let confirmOpen = false;

  return await appWindow.onCloseRequested(async (event) => {
    if (closingConfirmed || !checkHasUnsaved()) {
      return;
    }

    event.preventDefault();
    // Repeated Alt+F4 while the dialog is up must not stack more dialogs.
    if (confirmOpen) return;
    confirmOpen = true;
    let shouldClose = false;
    try {
      shouldClose = await confirmClose();
    } finally {
      confirmOpen = false;
    }
    if (shouldClose) {
      closingConfirmed = true;
      await appWindow.destroy();
    }
  });
}

export interface AvailableUpdate {
  version: string;
  install: (onProgress?: (downloaded: number, total: number | null) => void) => Promise<void>;
  /** Release the native update handle when the update is not installed. */
  close: () => Promise<void>;
}

/** Ask GitHub Releases for a newer signed build. Returns null when up to date. */
export async function checkForAppUpdate(): Promise<AvailableUpdate | null> {
  if (!isTauriRuntime()) return null;
  const { check } = await import("@tauri-apps/plugin-updater");
  const update = await check();
  if (!update) return null;
  return {
    version: update.version,
    install: async (onProgress) => {
      let downloaded = 0;
      let total: number | null = null;
      await update.downloadAndInstall((event) => {
        if (event.event === "Started") total = event.data.contentLength ?? null;
        if (event.event === "Progress") downloaded += event.data.chunkLength;
        onProgress?.(downloaded, total);
      });
      const { relaunch } = await import("@tauri-apps/plugin-process");
      await relaunch();
    },
    close: async () => {
      await update.close();
    },
  };
}

export async function getAppVersion(): Promise<string> {
  if (!isTauriRuntime()) return "dev";
  const { getVersion } = await import("@tauri-apps/api/app");
  return await getVersion();
}
