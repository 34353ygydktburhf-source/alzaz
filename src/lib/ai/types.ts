import type { AppRole } from "@/lib/navigation";
import type { PermissionKey } from "@/lib/permissions";
import type { CartLine, DiscountInput } from "@/lib/pos";

export type AiMode = "chat" | "live" | "lens";

export type AiModuleId =
  | "dashboard"
  | "pos"
  | "products"
  | "inventory"
  | "invoices"
  | "returns"
  | "customers"
  | "suppliers"
  | "expenses"
  | "reports"
  | "employees"
  | "settings";

export type AiSemanticType =
  | "product"
  | "product-price"
  | "stock-quantity"
  | "invoice"
  | "invoice-item"
  | "customer"
  | "supplier"
  | "report"
  | "statistic";

export type AiToolExecutionMode = "local" | "cloud";

export interface AiActiveInvoiceContext {
  shiftId: string;
  itemCount: number;
  lines: Pick<CartLine, "productId" | "name" | "unit" | "price" | "quantity">[];
  subtotal: number;
  discount: DiscountInput | null;
  discountValue: number;
  total: number;
}

export interface AiContextSlice {
  module: AiModuleId;
  pageTitle: string;
  selectedProductId?: string | null;
  selectedCustomerId?: string | null;
  selectedSupplierId?: string | null;
  selectedInvoiceNo?: number | null;
  activeInvoice?: AiActiveInvoiceContext | null;
  filters?: Record<string, string | number | boolean | null | undefined>;
  dateRange?: { from: string; to: string } | null;
  updatedAt: number;
}

export interface AiApplicationContext {
  route: string;
  module: AiModuleId;
  pageTitle: string;
  staff: {
    id: string;
    fullName: string;
    primaryRole: AppRole | null;
    roles: AppRole[];
    permittedCapabilities: PermissionKey[];
  } | null;
  activeSlice: AiContextSlice | null;
  isOnline: boolean;
  capturedAt: number;
}

export interface AiLensTarget {
  type: AiSemanticType;
  id: string;
  label?: string;
}

export interface AiLensResolvedEntity {
  target: AiLensTarget;
  title: string;
  subtitle?: string;
  authorized: boolean;
  metadata: Record<string, string | number | boolean | null>;
}

export interface AiLensAction {
  id: string;
  label: string;
  requiredPermission?: PermissionKey;
  executionMode: AiToolExecutionMode;
}

export interface AiToolDefinition {
  name: string;
  description: string;
  executionMode: AiToolExecutionMode;
  requiredPermission?: PermissionKey;
  requiresConfirmation: boolean;
}

export interface AiToolResult<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

export type AiStructuredPayload =
  | {
      kind: "products";
      title: string;
      items: Array<{
        id: string;
        name: string;
        price: number;
        stock: number;
        unit: string;
        stockStatus?: string;
      }>;
    }
  | {
      kind: "invoice";
      invoiceNo: number;
      total: number;
      paid: number;
      discount: number;
      itemCount: number;
      paymentMethod: string;
    }
  | {
      kind: "calculation";
      label: string;
      result: number;
      formula: string;
    }
  | {
      kind: "metrics";
      title: string;
      metrics: Array<{ label: string; value: string }>;
    }
  | {
      kind: "chart";
      title: string;
      subtitle?: string;
      chartType: "bar" | "line";
      points: Array<{ label: string; value: number; formattedValue?: string }>;
      insights?: Array<{ label: string; value: string }>;
    };

export interface AiMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  mode: AiMode;
  createdAt: string;
  structured?: AiStructuredPayload;
  toolsUsed?: string[];
}

export interface AiConversation {
  id: string;
  staffId: string;
  title: string;
  messages: AiMessage[];
  updatedAt: string;
}

export interface AiAuditEntry {
  id: string;
  timestamp: string;
  staffId: string;
  roles: AppRole[];
  toolName: string;
  executionMode: AiToolExecutionMode;
  confirmed: boolean;
  status: "allowed" | "denied" | "executed" | "failed";
  summary: string;
}
