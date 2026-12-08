import { Archive, PlayCircle, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";

import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { EmptyState } from "@/components/app/empty-state";
import { Field } from "@/components/app/field";
import { Money } from "@/components/app/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatDateTime, formatNumber } from "@/lib/format";
import { cartCount, type CartLine } from "@/lib/pos";
import type { HeldSale } from "@/lib/pos-data";

/* ---------------------------------------------------------------- Hold current cart */

export function HoldDialog({
  open,
  onOpenChange,
  lines,
  pending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lines: CartLine[];
  pending: boolean;
  onConfirm: (note: string) => void;
}) {
  const [note, setNote] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onConfirm(note);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>تعليق الفاتورة</DialogTitle>
          <DialogDescription>
            احفظ السلة ({formatNumber(lines.length)} صنف) لاستكمال البيع لاحقاً من أي وردية. لا يتم
            خصم المخزون حتى يتم الدفع.
          </DialogDescription>
        </DialogHeader>
        <form id="hold-form" className="grid gap-4" onSubmit={submit}>
          <Field label="ملاحظة (اختياري)">
            <Input
              value={note}
              maxLength={200}
              onChange={(e) => setNote(e.target.value)}
              placeholder="مثل اسم العميل أو رقم هاتفه"
              autoFocus
            />
          </Field>
        </form>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            إلغاء
          </Button>
          <Button type="submit" form="hold-form" loading={pending}>
            <Archive /> تعليق
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------------------------------------------------------- Held list */

export function HeldSalesDialog({
  open,
  onOpenChange,
  held,
  cartHasItems,
  busyId,
  onResume,
  onCancel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  held: HeldSale[];
  cartHasItems: boolean;
  busyId: string | null;
  onResume: (h: HeldSale) => void;
  onCancel: (h: HeldSale) => void;
}) {
  const [toCancel, setToCancel] = useState<HeldSale | null>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>الفواتير المعلقة</DialogTitle>
          <DialogDescription>
            {cartHasItems
              ? "عند الاستكمال سيتم تعليق السلة الحالية تلقائياً حتى لا تضيع."
              : "اختر فاتورة لاستكمال بيعها. يتم تحديث الأسعار والمخزون عند الاستكمال."}
          </DialogDescription>
        </DialogHeader>
        <div className="scrollbar-thin max-h-[60dvh] overflow-y-auto">
          {held.length === 0 ? (
            <EmptyState
              icon={Archive}
              title="لا توجد فواتير معلقة"
              description="استخدم زر «تعليق» في السلة لحفظ فاتورة واستكمالها لاحقاً"
            />
          ) : (
            <ul className="divide-y divide-border">
              {held.map((h) => (
                <li key={h.id} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-bold">
                      <Badge variant="neutral" className="num">
                        #{h.hold_no}
                      </Badge>
                      <span className="truncate">{h.note || "بدون ملاحظة"}</span>
                    </p>
                    <p className="mt-1 text-caption text-muted-foreground">
                      {formatNumber(h.items.length)} صنف · {formatNumber(cartCount(h.items))} قطعة ·{" "}
                      {h.held_by_name || "—"} · {formatDateTime(h.created_at)}
                    </p>
                    <p className="mt-1 truncate text-caption text-muted-foreground">
                      {h.items.map((l) => l.name).join("، ")}
                    </p>
                  </div>
                  <Money value={h.subtotal} className="text-sm font-bold" />
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      loading={busyId === h.id}
                      disabled={!!busyId}
                      onClick={() => onResume(h)}
                    >
                      <PlayCircle /> استكمال
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`إلغاء الفاتورة المعلقة ${h.hold_no}`}
                      disabled={!!busyId}
                      onClick={() => setToCancel(h)}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <ConfirmDialog
          open={!!toCancel}
          onOpenChange={(o) => !o && setToCancel(null)}
          title="إلغاء الفاتورة المعلقة؟"
          description="سيتم حذفها نهائياً من قائمة الفواتير المعلقة."
          confirmLabel="إلغاء الفاتورة"
          cancelLabel="رجوع"
          tone="danger"
          onConfirm={() => {
            if (toCancel) onCancel(toCancel);
            setToCancel(null);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}
