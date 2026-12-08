import type { QueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { canExecuteAiTool, recordAiAuditEntry } from "@/lib/ai/permissions";
import type {
  AiApplicationContext,
  AiToolDefinition,
  AiToolExecutionMode,
  AiToolResult,
} from "@/lib/ai/types";
import type { PermissionKey } from "@/lib/permissions";

export type AiToolCategory =
  | "products"
  | "invoices"
  | "customers"
  | "sales"
  | "financial"
  | "calculations"
  | "navigation"
  | "actions";

import type { SocialPlatformId } from "@/lib/social-links";

export interface AiActionBridge {
  navigate?: (to: string) => void;
  openSocialPlatform?: (platform: SocialPlatformId) => void;
  addToCart?: (productId: string, quantity: number) => boolean;
  updateCartQuantity?: (productId: string, quantity: number) => boolean;
  removeCartItem?: (productId: string) => boolean;
}

export interface AiToolExecutionContext {
  queryClient: QueryClient;
  appContext: AiApplicationContext;
  confirmed?: boolean;
  actionBridge?: AiActionBridge;
}

export interface RegisteredAiTool<
  TInput extends z.ZodTypeAny = z.ZodTypeAny,
  TOutput = unknown,
> extends AiToolDefinition {
  category: AiToolCategory;
  inputSchema: TInput;
  execute: (input: z.infer<TInput>, ctx: AiToolExecutionContext) => Promise<AiToolResult<TOutput>>;
}

export interface AiToolExecutionOutcome<T = unknown> extends AiToolResult<T> {
  toolName: string;
  requiresConfirmation?: boolean;
  deniedReason?:
    "UNAUTHENTICATED" | "PERMISSION_DENIED" | "VALIDATION_ERROR" | "CONFIRMATION_REQUIRED";
}

export class AiToolRegistry {
  private readonly tools = new Map<string, RegisteredAiTool>();

  register<TInput extends z.ZodTypeAny, TOutput>(tool: RegisteredAiTool<TInput, TOutput>) {
    this.tools.set(tool.name, tool as unknown as RegisteredAiTool);
    return this;
  }

  get(name: string): RegisteredAiTool | undefined {
    return this.tools.get(name);
  }

  listAll(): RegisteredAiTool[] {
    return [...this.tools.values()];
  }

  listAuthorized(
    roles: AiApplicationContext["staff"] extends infer S
      ? S extends { roles: infer R }
        ? R
        : never
      : never,
  ): RegisteredAiTool[] {
    return this.listAll().filter((t) => canExecuteAiTool(roles, t));
  }

  /**
   * Executes a registered tool through the full security pipeline:
   * 1. Identity check
   * 2. RBAC permission check
   * 3. Zod input validation
   * 4. Confirmation check for state-changing actions
   * 5. Handler execution
   * 6. Audit logging
   */
  async execute(
    name: string,
    rawInput: unknown,
    ctx: AiToolExecutionContext,
  ): Promise<AiToolExecutionOutcome> {
    const tool = this.tools.get(name);
    if (!tool) {
      return { ok: false, toolName: name, error: `الأداة "${name}" غير مسجلة.` };
    }

    const staff = ctx.appContext.staff;
    if (!staff) {
      return {
        ok: false,
        toolName: name,
        deniedReason: "UNAUTHENTICATED",
        error: "يجب تسجيل الدخول أولاً لتنفيذ هذا الطلب.",
      };
    }

    if (!canExecuteAiTool(staff.roles, tool)) {
      recordAiAuditEntry({
        staffId: staff.id,
        roles: staff.roles,
        toolName: name,
        executionMode: tool.executionMode,
        confirmed: Boolean(ctx.confirmed),
        status: "denied",
        summary: `رفض صلاحية للأداة ${name}`,
      });
      return {
        ok: false,
        toolName: name,
        deniedReason: "PERMISSION_DENIED",
        error: `ليس لديك صلاحية تنفيذ (${name}). الصلاحية المطلوبة: ${tool.requiredPermission ?? "مستخدم مصرح"}.`,
      };
    }

    const parsed = tool.inputSchema.safeParse(rawInput ?? {});
    if (!parsed.success) {
      return {
        ok: false,
        toolName: name,
        deniedReason: "VALIDATION_ERROR",
        error: `مدخلات غير صالحة للأداة ${name}: ${parsed.error.issues.map((i) => i.message).join("، ")}`,
      };
    }

    if (tool.requiresConfirmation && !ctx.confirmed) {
      return {
        ok: false,
        toolName: name,
        requiresConfirmation: true,
        deniedReason: "CONFIRMATION_REQUIRED",
        error: `العملية "${tool.description}" تتطلب تأكيداً صريحاً قبل التنفيذ.`,
      };
    }

    try {
      const result = await tool.execute(parsed.data, ctx);
      recordAiAuditEntry({
        staffId: staff.id,
        roles: staff.roles,
        toolName: name,
        executionMode: tool.executionMode,
        confirmed: Boolean(ctx.confirmed),
        status: result.ok ? "executed" : "failed",
        summary: result.ok ? `نجاح ${name}` : `فشل ${name}: ${result.error ?? "غير معروف"}`,
      });
      return { ...result, toolName: name };
    } catch (err) {
      const message = err instanceof Error ? err.message : "خطأ غير متوقع أثناء تنفيذ الأداة.";
      recordAiAuditEntry({
        staffId: staff.id,
        roles: staff.roles,
        toolName: name,
        executionMode: tool.executionMode,
        confirmed: Boolean(ctx.confirmed),
        status: "failed",
        summary: `استثناء في ${name}: ${message}`,
      });
      return { ok: false, toolName: name, error: message };
    }
  }
}

export function defineAiTool<TInput extends z.ZodTypeAny, TOutput>(def: {
  name: string;
  description: string;
  category: AiToolCategory;
  executionMode: AiToolExecutionMode;
  requiredPermission?: PermissionKey;
  requiresConfirmation: boolean;
  inputSchema: TInput;
  execute: (input: z.infer<TInput>, ctx: AiToolExecutionContext) => Promise<AiToolResult<TOutput>>;
}): RegisteredAiTool<TInput, TOutput> {
  return def;
}
