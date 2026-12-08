import { createFileRoute } from "@tanstack/react-router";
import type { ColumnDef } from "@tanstack/react-table";
import {
  Banknote,
  CreditCard,
  Minus,
  PackageSearch,
  Plus,
  Printer,
  Save,
  ShoppingCart,
  Trash2,
  TrendingUp,
  WifiOff,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { DataTable } from "@/components/app/data-table";
import { EmptyState } from "@/components/app/empty-state";
import { Money } from "@/components/app/money";
import { PageHeader } from "@/components/app/page-header";
import { SearchField } from "@/components/app/search-field";
import { StatCard } from "@/components/app/stat-card";
import { StatusBadge, type StatusKey } from "@/components/app/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { formatNumber } from "@/lib/format";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/design-system")({
  head: () => ({
    meta: pageMeta(
      "مكتبة المكونات",
      "الألوان والخطوط والأزرار والحقول والجداول الموحدة في LIV Cashier.",
    ),
  }),
  component: DesignSystemPage,
});

const SECTIONS = [
  ["colors", "الألوان"],
  ["type", "الخطوط"],
  ["buttons", "الأزرار"],
  ["inputs", "الحقول"],
  ["badges", "الحالات"],
  ["cards", "البطاقات"],
  ["pos", "عناصر البيع"],
  ["table", "الجداول"],
  ["feedback", "النوافذ والتنبيهات"],
  ["states", "التحميل والحالات الفارغة"],
] as const;

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24">
      <div className="mb-4">
        <h2 className="text-title">{title}</h2>
        {description && <p className="mt-1 text-caption text-muted-foreground">{description}</p>}
      </div>
      {children}
    </section>
  );
}

const SWATCHES = [
  { name: "Primary", token: "bg-primary", hex: "#2563EB" },
  { name: "Primary hover", token: "bg-primary-hover", hex: "#1D4ED8" },
  { name: "Primary light", token: "bg-primary-soft", hex: "#EFF6FF" },
  { name: "Background", token: "bg-background", hex: "#F5F7FB" },
  { name: "Surface", token: "bg-surface", hex: "#FFFFFF" },
  { name: "Text", token: "bg-foreground", hex: "#172033" },
  { name: "Secondary text", token: "bg-muted-foreground", hex: "#64748B" },
  { name: "Border", token: "bg-border", hex: "#E5EAF1" },
  { name: "Success", token: "bg-success", hex: "نجاح" },
  { name: "Warning", token: "bg-warning", hex: "تحذير" },
  { name: "Danger", token: "bg-destructive", hex: "خطر" },
  { name: "Info", token: "bg-info", hex: "معلومة" },
];

interface DemoInvoice {
  id: string;
  customer: string;
  items: number;
  total: number;
  status: StatusKey;
  cashier: string;
}

const DEMO_ROWS: DemoInvoice[] = [
  {
    id: "INV-10241",
    customer: "محمد عبد الله",
    items: 3,
    total: 1250.5,
    status: "paid",
    cashier: "سارة",
  },
  { id: "INV-10242", customer: "عميل نقدي", items: 1, total: 85, status: "paid", cashier: "سارة" },
  {
    id: "INV-10243",
    customer: "منى حسن",
    items: 7,
    total: 4320,
    status: "partial",
    cashier: "كريم",
  },
  {
    id: "INV-10244",
    customer: "أحمد سمير",
    items: 2,
    total: 640.75,
    status: "unpaid",
    cashier: "كريم",
  },
  {
    id: "INV-10245",
    customer: "عميل نقدي",
    items: 4,
    total: 312,
    status: "refunded",
    cashier: "سارة",
  },
  {
    id: "INV-10246",
    customer: "شركة النور",
    items: 12,
    total: 18950,
    status: "paid",
    cashier: "هالة",
  },
  {
    id: "INV-10247",
    customer: "يوسف إبراهيم",
    items: 1,
    total: 49.99,
    status: "draft",
    cashier: "هالة",
  },
  {
    id: "INV-10248",
    customer: "عميل نقدي",
    items: 5,
    total: 735.25,
    status: "paid",
    cashier: "كريم",
  },
];

const columns: ColumnDef<DemoInvoice, unknown>[] = [
  {
    accessorKey: "id",
    header: "رقم الفاتورة",
    cell: ({ getValue }) => (
      <span dir="ltr" className="num font-semibold">
        {getValue<string>()}
      </span>
    ),
  },
  { accessorKey: "customer", header: "العميل" },
  {
    accessorKey: "items",
    header: "الأصناف",
    cell: ({ getValue }) => <span className="num">{formatNumber(getValue<number>())}</span>,
  },
  {
    accessorKey: "total",
    header: "الإجمالي",
    cell: ({ getValue }) => <Money value={getValue<number>()} />,
  },
  {
    accessorKey: "status",
    header: "الحالة",
    enableSorting: false,
    cell: ({ getValue }) => <StatusBadge status={getValue<StatusKey>()} />,
  },
  { accessorKey: "cashier", header: "الكاشير" },
];

export function DesignSystemPage() {
  const [search, setSearch] = useState("");
  const [qty, setQty] = useState(2);
  const [tableState, setTableState] = useState<"data" | "loading" | "empty">("data");
  const [payment, setPayment] = useState<"cash" | "card">("cash");
  const filtered = DEMO_ROWS.filter(
    (r) => !search || r.customer.includes(search) || r.id.includes(search),
  );

  return (
    <div className="page-container">
      <PageHeader
        title="مكتبة المكونات"
        description="العناصر الموحدة التي تُبنى بها كل شاشات النظام. أي تعديل هنا ينعكس على التطبيق كله."
      />

      <nav
        aria-label="أقسام المكتبة"
        className="sticky top-header z-10 -mx-4 mb-8 overflow-x-auto border-b border-border bg-background/95 px-4 py-2 backdrop-blur-sm scrollbar-thin md:-mx-6 md:px-6"
      >
        <ul className="flex gap-1">
          {SECTIONS.map(([id, label]) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="block whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-surface hover:text-foreground"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="space-y-14">
        <Section
          id="colors"
          title="الألوان"
          description="لون أساسي واحد، خلفيات هادئة، وألوان دلالية للحالات فقط."
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {SWATCHES.map((s) => (
              <div key={s.name} className="surface-card overflow-hidden">
                <div className={cn("h-16 border-b border-border", s.token)} />
                <div className="p-3">
                  <p dir="ltr" className="text-end text-sm font-semibold">
                    {s.name}
                  </p>
                  <p dir="ltr" className="num text-end text-caption text-muted-foreground">
                    {s.hex}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section
          id="type"
          title="الخطوط"
          description="Cairo خط أساسي، مع أرقام غربية ثابتة العرض للمبالغ."
        >
          <Card>
            <CardContent className="divide-y divide-border p-0 md:p-0">
              {[
                ["text-display", "عنوان رئيسي للصفحة", "28 / 800"],
                ["text-title", "عنوان قسم أو نافذة", "22 / 700"],
                ["text-heading", "عنوان بطاقة", "17 / 700"],
                ["text-body", "نص أساسي للمحتوى والوصف داخل الشاشات.", "15 / 400"],
                ["text-caption text-muted-foreground", "نص ثانوي وتلميحات وتواريخ", "13 / 400"],
                ["text-overline text-muted-foreground", "تسمية مجموعة", "12 / 600"],
              ].map(([cls, sample, spec]) => (
                <div
                  key={cls}
                  className="flex items-baseline justify-between gap-4 px-5 py-4 md:px-6"
                >
                  <span className={cls}>{sample}</span>
                  <span dir="ltr" className="num shrink-0 text-caption text-muted-foreground">
                    {spec}
                  </span>
                </div>
              ))}
              <div className="flex flex-wrap items-baseline justify-between gap-4 px-5 py-4 md:px-6">
                <span className="text-caption text-muted-foreground">المبالغ المالية</span>
                <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
                  <Money value={1250.5} />
                  <Money value={-40} tone="auto" />
                  <Money value={18950} className="text-money-lg" />
                </div>
              </div>
            </CardContent>
          </Card>
        </Section>

        <Section
          id="buttons"
          title="الأزرار"
          description="أحجام من 32 حتى 56 بكسل. الأحجام الكبيرة مخصصة لشاشات اللمس في نقطة البيع."
        >
          <Card>
            <CardContent className="space-y-6 pt-5 md:pt-6">
              <div className="flex flex-wrap items-center gap-3">
                <Button>أساسي</Button>
                <Button variant="secondary">ثانوي</Button>
                <Button variant="soft">ناعم</Button>
                <Button variant="outline">محدد</Button>
                <Button variant="ghost">شفاف</Button>
                <Button variant="success">تأكيد الدفع</Button>
                <Button variant="destructive">حذف</Button>
                <Button variant="destructive-soft">إلغاء الفاتورة</Button>
                <Button variant="link">رابط</Button>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button size="sm">صغير</Button>
                <Button>افتراضي</Button>
                <Button size="lg">كبير</Button>
                <Button size="xl">
                  <ShoppingCart />
                  لمس
                </Button>
                <Button size="icon-sm" variant="secondary" aria-label="إضافة">
                  <Plus />
                </Button>
                <Button size="icon" variant="secondary" aria-label="طباعة">
                  <Printer />
                </Button>
                <Button size="icon-lg" variant="destructive-soft" aria-label="حذف">
                  <Trash2 />
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button>
                  <Save />
                  حفظ
                </Button>
                <Button loading>جارٍ الحفظ</Button>
                <Button disabled>غير متاح</Button>
              </div>
            </CardContent>
          </Card>
        </Section>

        <Section
          id="inputs"
          title="الحقول"
          description="ارتفاع 40 بكسل افتراضيًا و48 لشاشات اللمس، مع حالة خطأ واضحة."
        >
          <Card>
            <CardContent className="grid gap-5 pt-5 md:grid-cols-2 md:pt-6 xl:grid-cols-3">
              <FormField id="ds-name" label="اسم المنتج" required hint="سيظهر على الإيصال">
                <Input id="ds-name" placeholder="مثال: عصير برتقال 1 لتر" />
              </FormField>
              <FormField id="ds-price" label="سعر البيع" required>
                <div className="relative">
                  <Input
                    id="ds-price"
                    dir="ltr"
                    inputMode="decimal"
                    className="num pe-12 text-end"
                    defaultValue="45.00"
                  />
                  <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-caption font-semibold text-muted-foreground">
                    ج.م
                  </span>
                </div>
              </FormField>
              <FormField id="ds-cat" label="الصنف">
                <Select dir="rtl" defaultValue="drinks">
                  <SelectTrigger id="ds-cat">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="drinks">مشروبات</SelectItem>
                    <SelectItem value="snacks">وجبات خفيفة</SelectItem>
                    <SelectItem value="dairy">ألبان</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
              <FormField id="ds-barcode" label="الباركود" error="هذا الباركود مستخدم لمنتج آخر">
                <Input
                  id="ds-barcode"
                  dir="ltr"
                  className="num text-end"
                  aria-invalid
                  defaultValue="6221234567890"
                />
              </FormField>
              <FormField
                id="ds-disabled"
                label="الكمية المتاحة"
                hint="تُحسب تلقائيًا من حركات المخزون"
              >
                <Input id="ds-disabled" disabled defaultValue="124" className="num" />
              </FormField>
              <FormField id="ds-switch" label="يخضع للضريبة">
                <div className="flex h-10 items-center gap-3">
                  <Switch id="ds-switch" defaultChecked />
                  <span className="text-caption text-muted-foreground">
                    تطبق نسبة الضريبة من الإعدادات
                  </span>
                </div>
              </FormField>
              <div className="md:col-span-2 xl:col-span-3">
                <FormField id="ds-search" label="بحث بالاسم أو الباركود">
                  <SearchField
                    id="ds-search"
                    value={search}
                    onValueChange={setSearch}
                    barcode
                    shortcutHint="F3"
                    inputSize="lg"
                    placeholder="اكتب اسم المنتج أو امسح الباركود…"
                  />
                </FormField>
              </div>
            </CardContent>
          </Card>
        </Section>

        <Section
          id="badges"
          title="الحالات"
          description="مفردات موحدة لكل الحالات في الفواتير والمخزون والورديات."
        >
          <Card>
            <CardContent className="flex flex-wrap gap-2 pt-5 md:pt-6">
              {(
                [
                  "paid",
                  "partial",
                  "unpaid",
                  "refunded",
                  "draft",
                  "in_stock",
                  "low_stock",
                  "out_of_stock",
                  "active",
                  "inactive",
                  "open",
                  "closed",
                ] as StatusKey[]
              ).map((s) => (
                <StatusBadge key={s} status={s} />
              ))}
              <Badge variant="primary">جديد</Badge>
              <Badge variant="outline">خصم 10%</Badge>
            </CardContent>
          </Card>
        </Section>

        <Section id="cards" title="البطاقات">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="مبيعات اليوم"
              value={<Money value={24580} />}
              icon={TrendingUp}
              change={0.124}
              hint="عن أمس"
            />
            <StatCard
              label="المرتجعات"
              value={<Money value={1320} />}
              icon={Banknote}
              tone="danger"
              change={-0.035}
              hint="عن أمس"
            />
            <StatCard label="قيد التحميل" value="" icon={CreditCard} tone="info" loading />
            <Card>
              <CardHeader>
                <CardTitle>بطاقة محتوى</CardTitle>
                <CardDescription>عنوان ووصف ومحتوى وتذييل</CardDescription>
              </CardHeader>
              <CardContent className="text-caption text-muted-foreground">
                تُستخدم للنماذج والملخصات.
              </CardContent>
              <CardFooter className="justify-end">
                <Button size="sm" variant="secondary">
                  عرض
                </Button>
              </CardFooter>
            </Card>
          </div>
        </Section>

        <Section
          id="pos"
          title="عناصر البيع"
          description="أهداف لمس 48 بكسل على الأقل، والإجمالي دائمًا أوضح رقم في الشاشة."
        >
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {[
                ["عصير برتقال 1 لتر", 45, "in_stock"],
                ["مياه معدنية 600 مل", 8.5, "in_stock"],
                ["شيبسي عائلي", 25, "low_stock"],
                ["لبن كامل الدسم", 38, "out_of_stock"],
              ].map(([name, price, status]) => (
                <button
                  key={name as string}
                  type="button"
                  disabled={status === "out_of_stock"}
                  className="surface-card flex min-h-32 flex-col justify-between p-4 text-start transition-[border-color,transform] hover:border-primary/50 active:scale-[0.98] disabled:opacity-50"
                >
                  <span className="text-sm font-bold leading-snug">{name}</span>
                  <span className="mt-3 flex items-end justify-between gap-2">
                    <Money value={price as number} className="text-heading text-primary" />
                    {status !== "in_stock" && <StatusBadge status={status as StatusKey} />}
                  </span>
                </button>
              ))}
            </div>
            <Card className="flex flex-col">
              <CardHeader className="pb-3">
                <CardTitle>السلة</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">عصير برتقال 1 لتر</p>
                    <Money
                      value={45}
                      className="text-caption font-semibold text-muted-foreground"
                    />
                  </div>
                  <div className="flex items-center gap-1 rounded-xl border border-border p-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="إنقاص"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                    >
                      <Minus />
                    </Button>
                    <span className="num w-8 text-center text-heading">{qty}</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="زيادة"
                      onClick={() => setQty((q) => q + 1)}
                    >
                      <Plus />
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["cash", "نقدي", Banknote],
                      ["card", "بطاقة", CreditCard],
                    ] as const
                  ).map(([key, label, Icon]) => (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={payment === key}
                      onClick={() => setPayment(key)}
                      className={cn(
                        "flex h-touch items-center justify-center gap-2 rounded-xl border text-sm font-bold transition-colors",
                        payment === key
                          ? "border-primary bg-primary-soft text-primary"
                          : "border-border bg-surface hover:bg-surface-subtle",
                      )}
                    >
                      <Icon className="size-5" />
                      {label}
                    </button>
                  ))}
                </div>
              </CardContent>
              <CardFooter className="flex-col items-stretch gap-3 bg-surface-subtle py-4">
                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-muted-foreground">الإجمالي</span>
                  <Money value={45 * qty} className="text-money-lg" />
                </div>
                <Button size="xl" variant="success" block>
                  دفع وإصدار الفاتورة
                </Button>
              </CardFooter>
            </Card>
          </div>
        </Section>

        <Section
          id="table"
          title="الجداول"
          description="ترتيب بالنقر على العنوان، تقسيم للصفحات، وبطاقات بدل الأعمدة على الجوال."
        >
          <div className="mb-3 flex flex-wrap gap-2">
            {(["data", "loading", "empty"] as const).map((s) => (
              <Button
                key={s}
                size="sm"
                variant={tableState === s ? "soft" : "ghost"}
                onClick={() => setTableState(s)}
              >
                {s === "data" ? "بيانات" : s === "loading" ? "تحميل" : "فارغ"}
              </Button>
            ))}
          </div>
          <DataTable
            columns={columns}
            data={tableState === "empty" ? [] : filtered}
            loading={tableState === "loading"}
            pageSize={5}
            toolbar={
              <SearchField
                value={search}
                onValueChange={setSearch}
                placeholder="بحث برقم الفاتورة أو العميل…"
                className="max-w-sm"
              />
            }
            empty={{
              icon: PackageSearch,
              title: "لا توجد فواتير",
              description: "ستظهر الفواتير هنا بعد أول عملية بيع.",
            }}
            renderMobileRow={(r) => (
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{r.customer}</p>
                  <p dir="ltr" className="num text-end text-caption text-muted-foreground">
                    {r.id}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Money value={r.total} />
                  <StatusBadge status={r.status} />
                </div>
              </div>
            )}
          />
        </Section>

        <Section id="feedback" title="النوافذ والتنبيهات">
          <Card>
            <CardContent className="flex flex-wrap gap-3 pt-5 md:pt-6">
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="secondary">نافذة نموذج</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader className="text-start">
                    <DialogTitle>إضافة عميل</DialogTitle>
                    <DialogDescription>أدخل بيانات العميل الأساسية.</DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4">
                    <FormField id="dlg-name" label="الاسم" required>
                      <Input id="dlg-name" />
                    </FormField>
                    <FormField id="dlg-phone" label="رقم الهاتف">
                      <Input
                        id="dlg-phone"
                        dir="ltr"
                        inputMode="tel"
                        className="num text-end"
                        placeholder="01xxxxxxxxx"
                      />
                    </FormField>
                  </div>
                  <DialogFooter className="gap-2">
                    <Button onClick={() => toast.success("تم حفظ العميل")}>حفظ</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              <ConfirmDialog
                trigger={<Button variant="destructive-soft">نافذة تأكيد الحذف</Button>}
                tone="danger"
                title="حذف المنتج؟"
                description="سيتم حذف المنتج نهائيًا ولا يمكن التراجع. الفواتير السابقة لن تتأثر."
                confirmLabel="حذف المنتج"
                onConfirm={() => {
                  toast.success("تم الحذف");
                }}
              />
              <Button variant="ghost" onClick={() => toast.success("تم إصدار الفاتورة INV-10249")}>
                إشعار نجاح
              </Button>
              <Button variant="ghost" onClick={() => toast.error("الكمية المطلوبة أكبر من المتاح")}>
                إشعار خطأ
              </Button>
              <Button variant="ghost" onClick={() => toast.warning("المخزون منخفض لـ 3 منتجات")}>
                إشعار تحذير
              </Button>
              <Button variant="ghost" onClick={() => toast.info("تم فتح الوردية")}>
                إشعار معلومة
              </Button>
            </CardContent>
          </Card>
        </Section>

        <Section id="states" title="التحميل والحالات الفارغة">
          <div className="grid gap-4 md:grid-cols-3">
            <Card className="space-y-3 p-5">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-5/6" />
              <Skeleton className="h-10 w-32" />
            </Card>
            <Card>
              <EmptyState
                icon={PackageSearch}
                title="لا توجد منتجات"
                description="ابدأ بإضافة أول منتج لمتجرك."
                action={
                  <Button size="sm">
                    <Plus />
                    إضافة منتج
                  </Button>
                }
              />
            </Card>
            <Card>
              <EmptyState
                icon={WifiOff}
                tone="danger"
                title="تعذر تحميل البيانات"
                description="تحقق من الاتصال بالإنترنت ثم أعد المحاولة."
                action={
                  <Button size="sm" variant="secondary">
                    إعادة المحاولة
                  </Button>
                }
              />
            </Card>
          </div>
        </Section>
      </div>
    </div>
  );
}
