import { Check, Search, Sparkles } from "lucide-react";
import React, { useMemo, useState } from "react";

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
import {
  PRODUCT_DOMAINS,
  resolveProductIcon,
  SYSTEM_PRODUCT_ICONS,
  type ProductDomainId,
} from "@/lib/product-icons";
import { cn } from "@/lib/utils";

interface ProductIconPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  productName: string;
  selectedKey: string | null;
  onSelect: (key: string | null) => void;
}

export function ProductIconPickerDialog({
  open,
  onOpenChange,
  productName,
  selectedKey,
  onSelect,
}: ProductIconPickerDialogProps) {
  const [activeDomain, setActiveDomain] = useState<ProductDomainId | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [tempKey, setTempKey] = useState<string | null>(selectedKey);

  // Sync tempKey when dialog opens
  React.useEffect(() => {
    if (open) {
      setTempKey(selectedKey);
    }
  }, [open, selectedKey]);

  const domainCounts = useMemo(() => {
    const counts: Record<string, number> = { all: SYSTEM_PRODUCT_ICONS.length };
    for (const icon of SYSTEM_PRODUCT_ICONS) {
      counts[icon.domain] = (counts[icon.domain] || 0) + 1;
    }
    return counts;
  }, []);

  const filteredIcons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SYSTEM_PRODUCT_ICONS.filter((icon) => {
      const matchesDomain = activeDomain === "all" || icon.domain === activeDomain;
      const matchesSearch =
        !q || icon.label.toLowerCase().includes(q) || icon.key.toLowerCase().includes(q);
      return matchesDomain && matchesSearch;
    });
  }, [activeDomain, searchQuery]);

  const previewMeta = resolveProductIcon(productName || "منتج جديد", null, tempKey);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl sm:max-w-3xl p-0 overflow-hidden flex flex-col max-h-[88dvh]">
        <DialogHeader className="px-6 py-4 border-b border-border bg-surface-subtle/50">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Sparkles className="size-5" />
            </span>
            <div>
              <DialogTitle className="text-base font-bold text-foreground">
                مكتبة الأيقونات الملونة ثلاثية الأبعاد
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                اختر التخصص التجاري من اليمين ثم اختر الرمز المصمم خصيصاً لتمييز منتجك
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Two-Column Split View */}
        <div className="grid grid-cols-1 md:grid-cols-[230px_minmax(0,1fr)] flex-1 min-h-0 overflow-hidden">
          {/* ── Right Column: Domains List ── */}
          <div className="border-b md:border-b-0 md:border-e border-border bg-surface-subtle/30 p-3 overflow-y-auto scrollbar-thin space-y-1">
            <span className="text-[11px] font-bold text-muted-foreground px-2.5 py-1 block">
              المجالات والتخصصات
            </span>

            <button
              type="button"
              onClick={() => setActiveDomain("all")}
              className={cn(
                "w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition text-start",
                activeDomain === "all"
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-foreground hover:bg-surface-subtle",
              )}
            >
              <span>كل التخصصات</span>
              <span
                className={cn(
                  "text-[10px] px-1.5 py-0.5 rounded-full num",
                  activeDomain === "all"
                    ? "bg-primary-foreground/20"
                    : "bg-border text-muted-foreground",
                )}
              >
                {domainCounts.all}
              </span>
            </button>

            {PRODUCT_DOMAINS.map((dom) => {
              const isSelected = activeDomain === dom.id;
              return (
                <button
                  key={dom.id}
                  type="button"
                  onClick={() => setActiveDomain(dom.id)}
                  className={cn(
                    "w-full flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold transition text-start",
                    isSelected
                      ? "bg-primary text-primary-foreground shadow-xs font-bold"
                      : "text-foreground hover:bg-surface-subtle",
                  )}
                >
                  <span className="truncate">{dom.label}</span>
                  <span
                    className={cn(
                      "text-[10px] px-1.5 py-0.5 rounded-full num",
                      isSelected ? "bg-primary-foreground/20" : "bg-border text-muted-foreground",
                    )}
                  >
                    {domainCounts[dom.id] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          {/* ── Left Column: Search + Icons Grid + Live Preview ── */}
          <div className="flex flex-col min-h-0 bg-surface">
            {/* Search bar */}
            <div className="p-3 border-b border-border">
              <div className="relative">
                <Search className="absolute end-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن رمز… مثال: حليب، جبنة، تفاح، موبايل"
                  className="pe-9 h-9 text-xs"
                />
              </div>
            </div>

            {/* Icons Grid */}
            <div className="flex-1 overflow-y-auto p-4 scrollbar-thin">
              {filteredIcons.length === 0 ? (
                <p className="text-center py-10 text-xs text-muted-foreground">
                  لا توجد أيقونات مطابقة للبحث
                </p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                  {filteredIcons.map((item) => {
                    const isSelected = tempKey === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setTempKey(item.key)}
                        className={cn(
                          "group relative flex flex-col items-center justify-center gap-2 rounded-2xl border p-3 transition-all cursor-pointer",
                          isSelected
                            ? "border-primary bg-primary-soft/20 ring-2 ring-primary/30 shadow-xs"
                            : "border-border bg-surface hover:border-primary/40 hover:bg-surface-subtle/50 hover:shadow-xs",
                        )}
                      >
                        {isSelected && (
                          <span className="absolute top-1.5 start-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                            <Check className="size-2.5" />
                          </span>
                        )}
                        <div
                          className={cn(
                            "flex size-12 items-center justify-center rounded-xl border transition-transform group-hover:scale-110",
                            item.bgClass,
                          )}
                        >
                          {item.render("size-8")}
                        </div>
                        <span className="text-[11px] font-bold text-foreground text-center leading-tight line-clamp-1">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Live Preview Card */}
            <div className="border-t border-border bg-surface-subtle/50 p-3.5">
              <span className="text-[10px] font-bold text-muted-foreground block mb-2">
                معاينة حية لظهور المنتج في شاشة الكاشير:
              </span>
              <div className="flex items-center justify-between rounded-xl border border-border bg-surface p-2.5 shadow-2xs">
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      "flex size-10 items-center justify-center rounded-xl border shrink-0",
                      previewMeta.bgClass,
                    )}
                  >
                    {previewMeta.render("size-7")}
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-foreground leading-tight">
                      {productName || "اسم المنتج سيظهر هنا"}
                    </p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      الرمز المختار: {previewMeta.label}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-1 rounded-lg">
                  ج.م
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <DialogFooter className="px-6 py-3 border-t border-border bg-surface-subtle/30">
          <Button type="button" variant="ghost" size="sm" onClick={() => setTempKey(null)}>
            استخدام التعرف التلقائي الذكي
          </Button>
          <div className="flex-1" />
          <Button type="button" variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
            إلغاء
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onSelect(tempKey);
              onOpenChange(false);
            }}
          >
            اعتماد الأيقونة
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
