import { useQuery } from "@tanstack/react-query";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Banknote,
  Calculator,
  Layers,
  LockKeyhole,
  Package,
  Plus,
  Search,
  ShoppingCart,
  Sliders,
} from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { toggleGlobalCalculator } from "@/components/app/floating-calculator";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { productsQuery, type Product } from "@/lib/catalog";
import { formatNumber } from "@/lib/format";
import { type AppRole, visibleNav } from "@/lib/navigation";
import { getEffectiveProductPrice } from "@/lib/product-discounts";
import { resolveProductIcon } from "@/lib/product-icons";

export const ADD_TO_POS_CART_EVENT = "liv:add-to-pos-cart";
export const OPEN_DRAWER_EVENT = "liv:open-drawer-modal";

interface CommandPaletteProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roles: AppRole[];
}

export function CommandPalette({ open, onOpenChange, roles }: CommandPaletteProps) {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const onPos = pathname.startsWith("/pos");
  const groups = useMemo(() => (open ? visibleNav(roles) : []), [open, roles]);

  const { data: products = [] } = useQuery({ ...productsQuery, enabled: open });
  const [query, setQuery] = useState("");

  // Keyboard shortcut Ctrl+K or F3
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) || e.key === "F3") {
        e.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  const handleSelectProduct = (product: Product) => {
    if (product.stock <= 0) {
      toast.error(`"${product.name}" نفد من المخزون`);
      return;
    }

    if (onPos) {
      window.dispatchEvent(new CustomEvent(ADD_TO_POS_CART_EVENT, { detail: { product } }));
      toast.success(`تمت إضافة "${product.name}" إلى الفاتورة`);
      onOpenChange(false);
    } else {
      void navigate({ to: "/pos" }).then(() => {
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent(ADD_TO_POS_CART_EVENT, { detail: { product } }));
          toast.success(`تمت إضافة "${product.name}" إلى الفاتورة`);
        }, 150);
      });
      onOpenChange(false);
    }
  };

  // Filter active products matching search term or barcode (only when open)
  const matchedProducts = useMemo(() => {
    if (!open) return [];
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter((p) => {
        if (!p.is_active) return false;
        return (
          p.name.toLowerCase().includes(q) || (p.barcode && p.barcode.toLowerCase().includes(q))
        );
      })
      .slice(0, 10);
  }, [open, query, products]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="top-[15%] translate-y-0 overflow-hidden p-0 max-w-xl [&>button]:hidden">
        <DialogTitle className="sr-only">البحث الشامل والانتقال السريع</DialogTitle>
        <Command
          shouldFilter={false}
          className="[&_[cmdk-group-heading]]:px-3.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-input]]:h-13 [&_[cmdk-item]]:gap-3 [&_[cmdk-item]]:rounded-xl [&_[cmdk-item]]:px-3 [&_[cmdk-item]]:py-2.5"
        >
          <div className="flex items-center px-3 border-b border-border">
            <Search className="size-4.5 text-primary shrink-0 ms-1" />
            <CommandInput
              value={query}
              onValueChange={setQuery}
              placeholder={
                onPos
                  ? "ابحث باسم المنتج، الباركود، الشاشات، أو الإعدادات…"
                  : "ابحث عن شاشة، أمر سريع، أو منتج بالاسم والباركود…"
              }
              className="border-none focus:ring-0 text-sm font-medium"
            />
          </div>

          <CommandList className="max-h-[min(65vh,460px)] p-2 scrollbar-thin">
            <CommandEmpty className="py-6 text-center text-xs text-muted-foreground">
              لا توجد نتائج مطابقة لـ "{query}"
            </CommandEmpty>

            {/* ── Products Section (Instant Add to Cart) ── */}
            {matchedProducts.length > 0 && (
              <CommandGroup
                heading={`المنتجات والأصناف (${matchedProducts.length}) — اضغط للإضافة للفاتورة`}
              >
                {matchedProducts.map((p) => {
                  const iconMeta = resolveProductIcon(p.name, p.id);
                  const outOfStock = p.stock <= 0;
                  const eff = getEffectiveProductPrice(p);

                  return (
                    <CommandItem
                      key={p.id}
                      value={`product-${p.id}`}
                      onSelect={() => handleSelectProduct(p)}
                      className="cursor-pointer border border-transparent hover:border-border transition"
                    >
                      <div
                        className={`flex size-9 items-center justify-center rounded-xl border shrink-0 ${iconMeta.bgClass}`}
                      >
                        {iconMeta.render("size-6")}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-foreground text-sm truncate">
                            {p.name}
                          </span>
                          {eff.hasDiscount && (
                            <span className="rounded-full bg-violet-500/15 px-1.5 py-0.5 text-[9px] font-extrabold text-violet-700 dark:text-violet-300 border border-violet-500/30">
                              خصم
                            </span>
                          )}
                          {p.barcode && (
                            <span className="font-mono text-[10px] text-muted-foreground/70 bg-surface-subtle px-1.5 py-0.5 rounded border border-border/50">
                              {p.barcode}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-muted-foreground">
                          <span>الوحدة: {p.unit}</span>
                          <span>·</span>
                          <span
                            className={
                              outOfStock ? "text-destructive font-bold" : "text-success font-medium"
                            }
                          >
                            {outOfStock
                              ? "نفد من المخزون"
                              : `متاح: ${formatNumber(p.stock)} ${p.unit}`}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {eff.hasDiscount ? (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] text-muted-foreground line-through num">
                              {formatNumber(eff.originalPrice)}
                            </span>
                            <span className="font-black text-emerald-600 dark:text-emerald-400 font-mono text-sm num">
                              {formatNumber(eff.effectivePrice)}{" "}
                              <span className="text-[10px] font-normal text-muted-foreground">
                                ج.م
                              </span>
                            </span>
                          </div>
                        ) : (
                          <span className="font-black text-primary font-mono text-sm num">
                            {formatNumber(p.price)}{" "}
                            <span className="text-[10px] font-normal text-muted-foreground">
                              ج.م
                            </span>
                          </span>
                        )}
                        {!onPos && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenChange(false);
                              void navigate({ to: "/products" });
                            }}
                            title="عرض في صفحة المنتجات"
                            className="rounded-lg border border-border bg-surface px-2 py-1 text-[10px] font-bold text-foreground hover:bg-surface-subtle transition"
                          >
                            المنتجات
                          </button>
                        )}
                        <div className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition">
                          <Plus className="size-3.5" />
                        </div>
                      </div>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            )}

            {matchedProducts.length > 0 && <CommandSeparator className="my-1.5" />}

            {/* ── Quick Actions & System Settings ── */}
            <CommandGroup heading="أوامر سريعة وإعدادات">
              <CommandItem
                value="action-calc"
                onSelect={() => {
                  onOpenChange(false);
                  toggleGlobalCalculator(true);
                }}
                className="cursor-pointer"
              >
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Calculator className="size-4" />
                </div>
                <div className="flex-1">
                  <span className="font-bold text-foreground text-xs block">
                    فتح الآلة الحاسبة الذكية
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    آلة حاسبة زجاجية شفافة عائمة
                  </span>
                </div>
                <CommandShortcut>Alt + C</CommandShortcut>
              </CommandItem>

              <CommandItem
                value="action-drawer"
                onSelect={() => {
                  onOpenChange(false);
                  window.dispatchEvent(new CustomEvent(OPEN_DRAWER_EVENT));
                }}
                className="cursor-pointer"
              >
                <div className="flex size-8 items-center justify-center rounded-lg bg-success/10 text-success">
                  <Banknote className="size-4" />
                </div>
                <div className="flex-1">
                  <span className="font-bold text-foreground text-xs block">
                    كشف حساب درج الكاشير
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    متابعة الصادرات والواردات ومطابقة العجز والزيادة
                  </span>
                </div>
              </CommandItem>

              <CommandItem
                value="action-pos-new"
                onSelect={() => {
                  onOpenChange(false);
                  void navigate({ to: "/pos" });
                }}
                className="cursor-pointer"
              >
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <ShoppingCart className="size-4" />
                </div>
                <div className="flex-1">
                  <span className="font-bold text-foreground text-xs block">
                    شاشة نقطة البيع (POS)
                  </span>
                  <span className="text-[10px] text-muted-foreground">
                    فتح شاشة الكاشير وتسجيل المبيعات
                  </span>
                </div>
                <CommandShortcut>F2</CommandShortcut>
              </CommandItem>
            </CommandGroup>

            <CommandSeparator className="my-1.5" />

            {/* ── Navigation Sections ── */}
            {groups.map((g) => (
              <CommandGroup key={g.label} heading={g.label}>
                {g.items
                  .filter(
                    (item) =>
                      !query.trim() ||
                      item.label.toLowerCase().includes(query.trim().toLowerCase()),
                  )
                  .map((item) => (
                    <CommandItem
                      key={item.to}
                      value={item.label}
                      onSelect={() => {
                        onOpenChange(false);
                        void navigate({ to: item.to });
                      }}
                      className="cursor-pointer"
                    >
                      <item.icon className="size-4 text-muted-foreground" />
                      <span className="text-xs font-semibold text-foreground">{item.label}</span>
                      {item.shortcut && <CommandShortcut>{item.shortcut}</CommandShortcut>}
                    </CommandItem>
                  ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
