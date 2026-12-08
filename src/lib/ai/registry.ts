import type {
  AiConversation,
  AiToolDefinition,
  AiToolExecutionMode,
  AiToolResult,
} from "@/lib/ai/types";

const AI_CONVERSATIONS_KEY = "liv:ai-conversations-v1";

/**
 * Structural tool catalog & offline/online service boundaries.
 * Phase 3 binds concrete local & cloud executors to these contracts.
 */
export const AI_TOOL_CATALOG: AiToolDefinition[] = [
  {
    name: "calculate_math_and_pricing",
    description: "حساب العمليات الرياضية، النسب، الخصومات، وأسعار الوزن بالكيلو",
    executionMode: "local",
    requiresConfirmation: false,
  },
  {
    name: "search_products",
    description: "البحث عن المنتجات بالاسم أو الباركود والتحقق من المخزون",
    executionMode: "local",
    requiresConfirmation: false,
  },
  {
    name: "get_invoice_details",
    description: "استرجاع تفاصيل فاتورة بيع ومرتجعاتها",
    executionMode: "local",
    requiresConfirmation: false,
  },
  {
    name: "get_inventory_alerts",
    description: "جلب نواقص المخزون والأصناف القريبة من النفاد",
    executionMode: "local",
    requiredPermission: "manage_inventory",
    requiresConfirmation: false,
  },
  {
    name: "get_financial_summary",
    description: "ملخص المبيعات والأرباح وتوزيع القنوات",
    executionMode: "cloud",
    requiredPermission: "view_reports",
    requiresConfirmation: false,
  },
  {
    name: "pos_cart_action",
    description: "إضافة صنف أو تطبيق خصم على الفاتورة النشطة",
    executionMode: "local",
    requiredPermission: "pos",
    requiresConfirmation: true,
  },
  {
    name: "navigate_to_screen",
    description: "الانتقال إلى شاشة محددة داخل النظام",
    executionMode: "local",
    requiresConfirmation: false,
  },
];

export interface AiEngineBoundary {
  mode: AiToolExecutionMode;
  isAvailable: () => boolean;
  executeTool?: (name: string, params: Record<string, unknown>) => Promise<AiToolResult>;
}

export function getStoredAiConversations(staffId: string): AiConversation[] {
  if (typeof window === "undefined" || !staffId) return [];
  try {
    const raw = localStorage.getItem(AI_CONVERSATIONS_KEY);
    const all = raw ? (JSON.parse(raw) as AiConversation[]) : [];
    return all.filter((c) => c.staffId === staffId);
  } catch {
    return [];
  }
}

export function saveStoredAiConversations(staffId: string, conversations: AiConversation[]): void {
  if (typeof window === "undefined" || !staffId) return;
  try {
    const raw = localStorage.getItem(AI_CONVERSATIONS_KEY);
    const all = raw ? (JSON.parse(raw) as AiConversation[]) : [];
    const others = all.filter((c) => c.staffId !== staffId);
    localStorage.setItem(
      AI_CONVERSATIONS_KEY,
      JSON.stringify([...conversations.slice(0, 30), ...others]),
    );
  } catch {
    // ignore storage quota errors
  }
}
