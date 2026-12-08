import { hasRolePermission } from "@/lib/permissions";
import type { AiApplicationContext, AiLensResolvedEntity } from "@/lib/ai/types";

export interface AiContextualSuggestion {
  id: string;
  label: string;
  prompt: string;
}

/**
 * Generates non-intrusive, permission-aware contextual suggestions
 * based on the active module, live invoice, or selected Lens entity.
 */
export function buildContextualSuggestions(
  ctx: AiApplicationContext,
  lensEntity: AiLensResolvedEntity | null,
): AiContextualSuggestion[] {
  const roles = ctx.staff?.roles ?? [];
  const canViewReports = hasRolePermission(roles, "view_reports");
  const suggestions: AiContextualSuggestion[] = [];

  if (lensEntity) {
    if (lensEntity.target.type === "product" || lensEntity.target.type === "product-price") {
      suggestions.push({
        id: "lens-stock",
        label: `فحص مخزون ${lensEntity.title}`,
        prompt: `المنتجات اللي مخزونها أقل من 5`,
      });
    } else if (lensEntity.target.type === "invoice") {
      suggestions.push({
        id: "lens-inv",
        label: `تحليل فاتورة #${lensEntity.target.id}`,
        prompt: `فاتورة #${lensEntity.target.id}`,
      });
    }
  }

  switch (ctx.module) {
    case "pos":
      if (ctx.activeSlice?.activeInvoice) {
        suggestions.push(
          { id: "pos-total", label: "إجمالي الفاتورة", prompt: "الإجمالي كام؟" },
          {
            id: "pos-disc",
            label: "احسب خصم 10%",
            prompt: `خصم 10% على ${ctx.activeSlice.activeInvoice.total}`,
          },
        );
      }
      suggestions.push(
        { id: "pos-drawer", label: "كاش الدرج", prompt: "درج الكاش" },
        { id: "pos-low", label: "نواقص المخزون", prompt: "نواقص المخزون" },
      );
      break;

    case "products":
    case "inventory":
      suggestions.push(
        { id: "inv-low", label: "مخزون أقل من 5", prompt: "المنتجات اللي مخزونها أقل من 5" },
        { id: "prod-200", label: "أقل من 200 جنيه", prompt: "اعرض المنتجات أقل من 200 جنيه" },
      );
      if (canViewReports) {
        suggestions.push({
          id: "inv-slow",
          label: "مخزون عالي ومبيعات قليلة",
          prompt: "اعرض المنتجات اللي مبيعاتها قليلة ومخزونها عالي",
        });
      }
      break;

    case "invoices":
      if (ctx.activeSlice?.selectedInvoiceNo) {
        suggestions.push({
          id: "inv-open",
          label: `تفاصيل #${ctx.activeSlice.selectedInvoiceNo}`,
          prompt: `فاتورة #${ctx.activeSlice.selectedInvoiceNo}`,
        });
      }
      suggestions.push({ id: "inv-today", label: "مبيعات اليوم", prompt: "مبيعات اليوم" });
      break;

    case "customers":
      suggestions.push({
        id: "cust-due",
        label: "الأرصدة الآجلة",
        prompt: "إجمالي الأرصدة الآجلة",
      });
      break;

    case "reports":
    case "dashboard":
      suggestions.push({ id: "dash-today", label: "مبيعات اليوم", prompt: "مبيعات اليوم" });
      if (canViewReports) {
        suggestions.push({ id: "rep-profit", label: "ملخص الأرباح", prompt: "ملخص الأرباح" });
      }
      break;

    default:
      suggestions.push({ id: "def-today", label: "مبيعات اليوم", prompt: "مبيعات اليوم" });
      break;
  }

  return suggestions.slice(0, 4);
}
