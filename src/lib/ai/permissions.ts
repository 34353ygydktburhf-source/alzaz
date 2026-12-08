import type { AppRole } from "@/lib/navigation";
import { hasRolePermission, PERMISSION_DEFINITIONS, type PermissionKey } from "@/lib/permissions";
import type { AiApplicationContext, AiAuditEntry, AiToolDefinition } from "@/lib/ai/types";

const AI_AUDIT_KEY = "liv:ai-audit-v1";
const MAX_AUDIT_ENTRIES = 200;

/** Resolves all permitted capabilities for the active user via the existing RBAC system. */
export function getPermittedAiCapabilities(roles: AppRole[]): PermissionKey[] {
  return PERMISSION_DEFINITIONS.filter((p) => hasRolePermission(roles, p.key)).map((p) => p.key);
}

/** Enforces existing application permissions before any AI tool or Lens action can run. */
export function canExecuteAiTool(
  roles: AppRole[],
  tool: Pick<AiToolDefinition, "requiredPermission">,
): boolean {
  if (!roles.length) return false;
  if (!tool.requiredPermission) return true;
  return hasRolePermission(roles, tool.requiredPermission);
}

/** Strips restricted fields or context slices based on role permissions before exposing context to AI. */
export function sanitizeContextForRole(ctx: AiApplicationContext): AiApplicationContext {
  const roles = ctx.staff?.roles ?? [];
  const canViewReports = hasRolePermission(roles, "view_reports");
  const canManageSuppliers = hasRolePermission(roles, "manage_suppliers");

  if (!ctx.activeSlice) return ctx;

  const slice = { ...ctx.activeSlice };
  if (slice.module === "reports" && !canViewReports) {
    delete slice.filters;
    delete slice.dateRange;
  }
  if (slice.module === "suppliers" && !canManageSuppliers) {
    slice.selectedSupplierId = null;
  }

  return {
    ...ctx,
    activeSlice: slice,
  };
}

/** Checks whether a captured context snapshot is older than the allowed freshness window. */
export function isAiContextStale(capturedAt: number, maxAgeMs = 30_000, now = Date.now()): boolean {
  return now - capturedAt > maxAgeMs;
}

export function getAiAuditLog(): AiAuditEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(AI_AUDIT_KEY);
    return raw ? (JSON.parse(raw) as AiAuditEntry[]) : [];
  } catch {
    return [];
  }
}

export function recordAiAuditEntry(entry: Omit<AiAuditEntry, "id" | "timestamp">): AiAuditEntry {
  const full: AiAuditEntry = {
    ...entry,
    id: `ai-audit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    const next = [full, ...getAiAuditLog()].slice(0, MAX_AUDIT_ENTRIES);
    localStorage.setItem(AI_AUDIT_KEY, JSON.stringify(next));
  }
  return full;
}
