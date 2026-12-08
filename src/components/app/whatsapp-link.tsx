import { MessageCircle } from "lucide-react";

import { cn } from "@/lib/utils";

/** Converts local phone numbers (e.g. Egyptian 01xxxxxxxxx) into a clean international WhatsApp number. */
export function normalizeWhatsAppNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d]/g, "");
  if (digits.length < 8) return null;
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0") && digits.length === 11) return `20${digits.slice(1)}`;
  return digits;
}

export function WhatsAppIconButton({
  phone,
  className,
  size = "sm",
}: {
  phone: string | null | undefined;
  className?: string;
  size?: "xs" | "sm";
}) {
  const normalized = normalizeWhatsAppNumber(phone);
  if (!normalized) return null;

  return (
    <a
      href={`https://wa.me/${normalized}`}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      title={`فتح محادثة واتساب: ${phone}`}
      aria-label={`فتح واتساب ${phone}`}
      className={cn(
        "inline-flex items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 hover:bg-emerald-500 hover:text-white transition-colors border border-emerald-500/30",
        size === "xs" ? "size-5" : "size-6",
        className,
      )}
    >
      <MessageCircle className={size === "xs" ? "size-3" : "size-3.5"} />
    </a>
  );
}
