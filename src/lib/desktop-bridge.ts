export type BackupReason = "shift_close" | "periodic" | "manual";

export interface DesktopBackupInfo {
  fileName: string;
  filePath: string;
  reason: BackupReason;
  createdAt: string;
  sizeBytes: number;
}

export interface LivDesktopApi {
  platform: string;
  loadStoreData: () => Promise<Record<string, string> | null>;
  saveStoreData: (snapshot: Record<string, string>) => Promise<{ ok: boolean }>;
  saveStoreDataSync?: (snapshot: Record<string, string>) => { ok: boolean };
  saveBackup: (
    snapshot: Record<string, string>,
    reason: BackupReason,
  ) => Promise<{ ok: boolean; filePath?: string; backupDir?: string }>;
  getBackupDir: () => Promise<string>;
  chooseBackupDir: () => Promise<string | null>;
  listBackups: () => Promise<DesktopBackupInfo[]>;
  restoreBackup: (filePath: string) => Promise<Record<string, string> | null>;
  setPendingExitState: (pendingCount: number) => void;
  openExternal?: (appUrl: string, webUrl: string) => Promise<{ ok: boolean }>;
}

declare global {
  interface Window {
    livDesktop?: LivDesktopApi;
  }
}

export function isDesktopApp(): boolean {
  return typeof window !== "undefined" && Boolean(window.livDesktop);
}

/** Resolves public asset path safely for both Web routes and Electron file:// protocol. */
export function assetUrl(fileName: string): string {
  const clean = fileName.replace(/^\/+/, "");
  return isDesktopApp() ? `./${clean}` : `/${clean}`;
}

/** Collects all LIV Cashier local keys into a single serializable snapshot. */
export function collectLocalStoreSnapshot(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const snapshot: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (!key) continue;
    if (key.startsWith("liv:") || key.startsWith("liv_")) {
      const val = localStorage.getItem(key);
      if (val !== null) snapshot[key] = val;
    }
  }
  return snapshot;
}

/** Restores a snapshot into localStorage and clears stale app keys not present in the snapshot. */
export function applyLocalStoreSnapshot(snapshot: Record<string, string>) {
  if (typeof window === "undefined") return;
  const keysToRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (!key) continue;
    if ((key.startsWith("liv:") || key.startsWith("liv_")) && !(key in snapshot)) {
      keysToRemove.push(key);
    }
  }
  for (const key of keysToRemove) {
    localStorage.removeItem(key);
  }
  for (const [key, val] of Object.entries(snapshot)) {
    if (key.startsWith("liv:") || key.startsWith("liv_")) {
      localStorage.setItem(key, val);
    }
  }
}

/** Hydrates localStorage from disk storage when running in Windows Desktop mode. */
export async function hydrateFromDesktopDisk(): Promise<boolean> {
  if (!isDesktopApp() || !window.livDesktop) return false;
  try {
    const diskData = await window.livDesktop.loadStoreData();
    if (!diskData || Object.keys(diskData).length === 0) return false;
    applyLocalStoreSnapshot(diskData);
    return true;
  } catch {
    return false;
  }
}

/** Persists all local data to the Windows disk store. */
export async function syncSnapshotToDesktopDisk(): Promise<boolean> {
  if (!isDesktopApp() || !window.livDesktop) return false;
  try {
    const snapshot = collectLocalStoreSnapshot();
    const res = await window.livDesktop.saveStoreData(snapshot);
    return res.ok;
  } catch {
    return false;
  }
}

/** Persists all local data synchronously during window unload. */
export function syncSnapshotToDesktopDiskSync(): boolean {
  if (!isDesktopApp() || !window.livDesktop) return false;
  try {
    const snapshot = collectLocalStoreSnapshot();
    if (window.livDesktop.saveStoreDataSync) {
      return window.livDesktop.saveStoreDataSync(snapshot).ok;
    }
    void window.livDesktop.saveStoreData(snapshot);
    return true;
  } catch {
    return false;
  }
}

/** Triggers a timestamped backup file inside the "النسخة الاحتياطية" folder on Windows disk. */
export async function triggerDesktopBackup(
  reason: BackupReason,
): Promise<{ ok: boolean; filePath?: string; backupDir?: string }> {
  const snapshot = collectLocalStoreSnapshot();
  if (isDesktopApp() && window.livDesktop) {
    try {
      await window.livDesktop.saveStoreData(snapshot);
      return await window.livDesktop.saveBackup(snapshot, reason);
    } catch {
      return { ok: false };
    }
  }
  return { ok: false };
}

/** Notifies Electron's window close guard about pending held invoices. */
export function notifyDesktopPendingExit(pendingCount: number) {
  if (isDesktopApp() && window.livDesktop) {
    window.livDesktop.setPendingExitState(pendingCount);
  }
}
