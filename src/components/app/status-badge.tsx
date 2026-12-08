import { Badge, type BadgeProps } from "@/components/ui/badge";

/** Shared status vocabulary so every screen labels states the same way. */
const STATUS = {
  paid: { label: "مدفوعة", variant: "success" },
  partial: { label: "مدفوعة جزئيًا", variant: "warning" },
  unpaid: { label: "غير مدفوعة", variant: "danger" },
  refunded: { label: "مسترجعة", variant: "info" },
  draft: { label: "مسودة", variant: "neutral" },
  in_stock: { label: "متوفر", variant: "success" },
  low_stock: { label: "مخزون منخفض", variant: "warning" },
  out_of_stock: { label: "نفد", variant: "danger" },
  active: { label: "نشط", variant: "success" },
  inactive: { label: "موقوف", variant: "neutral" },
  open: { label: "مفتوحة", variant: "primary" },
  closed: { label: "مغلقة", variant: "neutral" },
} as const satisfies Record<string, { label: string; variant: BadgeProps["variant"] }>;

export type StatusKey = keyof typeof STATUS;

export function StatusBadge({ status, className }: { status: StatusKey; className?: string }) {
  const s = STATUS[status];
  return (
    <Badge variant={s.variant} dot className={className}>
      {s.label}
    </Badge>
  );
}
