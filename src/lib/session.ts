/** Open files, recent files and first-run flag. Kept in the WebView's storage. */
export interface SavedSession {
  paths: string[];
  active: string | null;
}

const MAX_RECENT = 12;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is full or disabled: the app works without it.
  }
}

export const loadSession = () =>
  read<SavedSession>("markflow.session", { paths: [], active: null });
export const saveSession = (session: SavedSession) => write("markflow.session", session);

export const loadRecent = () => read<string[]>("markflow.recent", []);

export function addRecent(list: string[], path: string): string[] {
  const next = [path, ...list.filter((p) => p !== path)].slice(0, MAX_RECENT);
  write("markflow.recent", next);
  return next;
}

export function removeRecent(list: string[], path: string): string[] {
  const next = list.filter((p) => p !== path);
  write("markflow.recent", next);
  return next;
}

export function clearRecent(): string[] {
  write("markflow.recent", []);
  return [];
}

/** True once, on the very first start. */
export function isFirstRun(): boolean {
  const first = !read("markflow.started", false);
  if (first) write("markflow.started", true);
  return first;
}
