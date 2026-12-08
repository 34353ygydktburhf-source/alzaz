import { normalizeWhatsAppNumber } from "@/components/app/whatsapp-link";
import { formatDateTime, formatMoney } from "@/lib/format";
import { openSocialPlatform } from "@/lib/social-links";

export interface ShareableInvoiceData {
  storeName: string;
  invoiceNo: number;
  createdAt: string;
  cashierName?: string | null;
  customerName?: string | null;
  methodLabel: string;
  lines: Array<{ name: string; quantity: number; price: number; unit?: string }>;
  subtotal: number;
  discount: number;
  total: number;
  paid: number;
  change: number;
}

export function formatInvoiceShareText(d: ShareableInvoiceData): string {
  const itemLines = d.lines
    .map(
      (l) =>
        `• ${l.name} (${l.quantity}${l.unit ? ` ${l.unit}` : ""}) = ${formatMoney(l.price * l.quantity)}`,
    )
    .join("\n");

  const parts = [
    `*${d.storeName}*`,
    `فاتورة رقم: #${d.invoiceNo}`,
    `التاريخ: ${formatDateTime(d.createdAt)}`,
    d.customerName ? `العميل: ${d.customerName}` : null,
    d.cashierName ? `الكاشير: ${d.cashierName}` : null,
    `طريقة الدفع: ${d.methodLabel}`,
    `----------------`,
    itemLines,
    `----------------`,
    `المجموع: ${formatMoney(d.subtotal)}`,
    d.discount > 0 ? `الخصم: -${formatMoney(d.discount)}` : null,
    `*الإجمالي: ${formatMoney(d.total)}*`,
    `المدفوع: ${formatMoney(d.paid)}`,
    d.change > 0 ? `الباقي: ${formatMoney(d.change)}` : null,
  ].filter(Boolean);

  return parts.join("\n");
}

export function shareInvoiceViaWhatsApp(text: string, phone?: string | null) {
  const normalized = normalizeWhatsAppNumber(phone);
  const encoded = encodeURIComponent(text);
  const url = normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
  openSocialPlatform("whatsapp", url);
}

export async function shareInvoiceExternal(
  title: string,
  text: string,
): Promise<"shared" | "copied"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text });
      return "shared";
    } catch {
      // fall through to clipboard
    }
  }
  if (typeof navigator !== "undefined" && navigator.clipboard) {
    await navigator.clipboard.writeText(text);
  }
  return "copied";
}
