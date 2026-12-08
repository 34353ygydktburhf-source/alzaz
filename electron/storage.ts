import fs from "node:fs";
import path from "node:path";

export type BackupReason = "shift_close" | "periodic" | "manual";

export interface BackupEntry {
  fileName: string;
  filePath: string;
  reason: BackupReason;
  createdAt: string;
  sizeBytes: number;
}

const MAX_BACKUPS_TO_KEEP = 50;

export class DesktopStorageManager {
  private readonly dataDir: string;
  private readonly storeFile: string;
  private readonly configFile: string;

  constructor(userDataPath: string) {
    this.dataDir = path.join(userDataPath, "data");
    this.storeFile = path.join(this.dataDir, "store-data.json");
    this.configFile = path.join(this.dataDir, "desktop-config.json");
    fs.mkdirSync(this.dataDir, { recursive: true });
  }

  private atomicWriteJson(filePath: string, payload: unknown) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmpPath = `${filePath}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), "utf8");
    fs.renameSync(tmpPath, filePath);
  }

  getBackupDir(): string {
    try {
      if (fs.existsSync(this.configFile)) {
        const cfg = JSON.parse(fs.readFileSync(this.configFile, "utf8")) as { backupDir?: string };
        if (cfg.backupDir) {
          fs.mkdirSync(cfg.backupDir, { recursive: true });
          return cfg.backupDir;
        }
      }
    } catch {
      // fallback to default
    }
    const defaultDir = path.join(path.dirname(this.dataDir), "النسخة الاحتياطية");
    fs.mkdirSync(defaultDir, { recursive: true });
    return defaultDir;
  }

  setBackupDir(dirPath: string): string {
    const resolved =
      path.basename(dirPath) === "النسخة الاحتياطية"
        ? dirPath
        : path.join(dirPath, "النسخة الاحتياطية");
    fs.mkdirSync(resolved, { recursive: true });
    this.atomicWriteJson(this.configFile, { backupDir: resolved });
    return resolved;
  }

  loadStoreData(): Record<string, string> | null {
    try {
      if (!fs.existsSync(this.storeFile)) return null;
      return JSON.parse(fs.readFileSync(this.storeFile, "utf8")) as Record<string, string>;
    } catch {
      return null;
    }
  }

  saveStoreData(snapshot: Record<string, string>): { ok: boolean } {
    try {
      this.atomicWriteJson(this.storeFile, snapshot);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  }

  saveBackup(snapshot: Record<string, string>, reason: BackupReason) {
    try {
      const backupDir = this.getBackupDir();
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const fileName = `liv-backup-${stamp}-${reason}.json`;
      const filePath = path.join(backupDir, fileName);
      this.atomicWriteJson(filePath, {
        app: "LIV Cashier",
        version: 1,
        reason,
        createdAt: new Date().toISOString(),
        snapshot,
      });
      this.pruneOldBackups(backupDir);
      return { ok: true, filePath, backupDir };
    } catch {
      return { ok: false };
    }
  }

  private pruneOldBackups(backupDir: string) {
    try {
      const files = fs
        .readdirSync(backupDir)
        .filter((f) => f.startsWith("liv-backup-") && f.endsWith(".json"))
        .map((f) => {
          const full = path.join(backupDir, f);
          return { full, mtimeMs: fs.statSync(full).mtimeMs };
        })
        .sort((a, b) => b.mtimeMs - a.mtimeMs);

      for (const extra of files.slice(MAX_BACKUPS_TO_KEEP)) {
        fs.unlinkSync(extra.full);
      }
    } catch {
      // ignore pruning error
    }
  }

  listBackups(): BackupEntry[] {
    try {
      const backupDir = this.getBackupDir();
      return fs
        .readdirSync(backupDir)
        .filter((f) => f.startsWith("liv-backup-") && f.endsWith(".json"))
        .map((fileName) => {
          const filePath = path.join(backupDir, fileName);
          const stat = fs.statSync(filePath);
          const reason: BackupReason = fileName.includes("shift_close")
            ? "shift_close"
            : fileName.includes("periodic")
              ? "periodic"
              : "manual";
          return {
            fileName,
            filePath,
            reason,
            createdAt: stat.mtime.toISOString(),
            sizeBytes: stat.size,
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } catch {
      return [];
    }
  }

  restoreBackup(filePath: string): Record<string, string> | null {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as {
        snapshot?: Record<string, string>;
      };
      if (!parsed.snapshot) return null;
      this.saveStoreData(parsed.snapshot);
      return parsed.snapshot;
    } catch {
      return null;
    }
  }
}
