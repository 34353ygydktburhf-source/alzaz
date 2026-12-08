import systemPromptTemplate from "@/lib/ai/system-prompt.md?raw";
import type { AiApplicationContext } from "@/lib/ai/types";

export function getBaseSystemPrompt(): string {
  return systemPromptTemplate.trim();
}

/**
 * Builds the runtime system prompt by combining the externalized markdown
 * personality/rules with the sanitized, minimal live application context.
 */
export function buildLivAiSystemPrompt(
  context: AiApplicationContext,
  permittedToolNames: string[],
): string {
  const slice = context.activeSlice;
  const contextLines = [
    `المسار الحالي: ${context.route}`,
    `الوحدة الحالية: ${context.module} (${context.pageTitle})`,
    `حالة الاتصال: ${context.isOnline ? "متصل" : "أوفلاين (أدوات محلية فقط)"}`,
    `المستخدم: ${context.staff?.fullName ?? "غير مسجل"} | الدور: ${context.staff?.primaryRole ?? "—"}`,
    `الأدوات المتاحة لهذا المستخدم: ${permittedToolNames.length ? permittedToolNames.join(", ") : "لا يوجد"}`,
  ];

  if (slice?.activeInvoice) {
    contextLines.push(
      `فاتورة نشطة في نقطة البيع: ${slice.activeInvoice.itemCount} أصناف، الإجمالي ${slice.activeInvoice.total}`,
    );
  }
  if (slice?.selectedProductId) {
    contextLines.push(`المنتج المحدد: ${slice.selectedProductId}`);
  }
  if (slice?.selectedCustomerId) {
    contextLines.push(`العميل المحدد: ${slice.selectedCustomerId}`);
  }
  if (slice?.selectedInvoiceNo != null) {
    contextLines.push(`الفاتورة المحددة: #${slice.selectedInvoiceNo}`);
  }

  return `${getBaseSystemPrompt()}\n\n## السياق الحي الحالي\n${contextLines.map((l) => `- ${l}`).join("\n")}`;
}
