import { Badge } from "@/components/ui/badge";
import { PAYMENT_LABELS, PAYMENT_STYLES, type PaymentMethod } from "@/lib/pos";
import { INVOICE_STATUS_LABELS, type InvoiceStatus } from "@/lib/sales";
import { cn } from "@/lib/utils";

const STATUS_VARIANT = {
  paid: "success",
  credit: "warning",
  partial_return: "info",
  returned: "neutral",
} as const;

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  return (
    <Badge variant={STATUS_VARIANT[status]} dot>
      {INVOICE_STATUS_LABELS[status]}
    </Badge>
  );
}

export function PaymentBadge({ method }: { method: PaymentMethod }) {
  const style = PAYMENT_STYLES[method];
  return (
    <Badge variant="neutral" className={cn("font-bold gap-1 border", style.cardClass)}>
      <span className={cn("rounded px-1 py-0 text-[9px] font-black", style.badgeClass)}>
        {style.code}
      </span>
      <span>{PAYMENT_LABELS[method]}</span>
    </Badge>
  );
}
