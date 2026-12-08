const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("livDesktop", {
  platform: process.platform,
  loadStoreData: () => ipcRenderer.invoke("liv:load-store"),
  saveStoreData: (snapshot: Record<string, string>) =>
    ipcRenderer.invoke("liv:save-store", snapshot),
  saveStoreDataSync: (snapshot: Record<string, string>) =>
    ipcRenderer.sendSync("liv:save-store-sync", snapshot),
  saveBackup: (snapshot: Record<string, string>, reason: string) =>
    ipcRenderer.invoke("liv:save-backup", snapshot, reason),
  getBackupDir: () => ipcRenderer.invoke("liv:get-backup-dir"),
  chooseBackupDir: () => ipcRenderer.invoke("liv:choose-backup-dir"),
  listBackups: () => ipcRenderer.invoke("liv:list-backups"),
  restoreBackup: (filePath: string) => ipcRenderer.invoke("liv:restore-backup", filePath),
  setPendingExitState: (pendingCount: number) => ipcRenderer.send("liv:pending-exit", pendingCount),
  openExternal: (appUrl: string, webUrl: string) =>
    ipcRenderer.invoke("liv:open-external", appUrl, webUrl),
});
