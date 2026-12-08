import { round2 } from "@/lib/pos";

export interface ProductDiscountRule {
  enabled: boolean;
  salePrice: number;
}

export interface ProductDiscountSaleLog {
  id: string;
  created_at: string;
  discountAmount: number;
  originalAmount: number;
}

const RULES_KEY = "liv:product-discounts-v1";
const LOG_KEY = "liv:product-discount-logs-v1";

let cachedRules: Record<string, ProductDiscountRule> | null = null;
let cachedLogs: ProductDiscountSaleLog[] | null = null;

export function getProductDiscountRules(): Record<string, ProductDiscountRule> {
  if (typeof window === "undefined") return {};
  if (cachedRules) return cachedRules;
  try {
    const raw = localStorage.getItem(RULES_KEY);
    cachedRules = raw ? (JSON.parse(raw) as Record<string, ProductDiscountRule>) : {};
    return cachedRules;
  } catch {
    return {};
  }
}

export function setProductDiscountRule(productId: string, rule: ProductDiscountRule | null): void {
  if (typeof window === "undefined") return;
  const current = { ...getProductDiscountRules() };
  if (!rule || !rule.enabled) {
    delete current[productId];
  } else {
    current[productId] = { enabled: true, salePrice: round2(Math.max(0, rule.salePrice)) };
  }
  cachedRules = current;
  localStorage.setItem(RULES_KEY, JSON.stringify(current));
}

export function getEffectiveProductPrice(product: { id: string; price: number }): {
  effectivePrice: number;
  originalPrice: number;
  discountPerUnit: number;
  hasDiscount: boolean;
} {
  const rule = getProductDiscountRules()[product.id];
  if (
    rule?.enabled &&
    Number.isFinite(rule.salePrice) &&
    rule.salePrice >= 0 &&
    rule.salePrice < product.price
  ) {
    const effectivePrice = round2(rule.salePrice);
    return {
      effectivePrice,
      originalPrice: product.price,
      discountPerUnit: round2(product.price - effectivePrice),
      hasDiscount: true,
    };
  }
  return {
    effectivePrice: product.price,
    originalPrice: product.price,
    discountPerUnit: 0,
    hasDiscount: false,
  };
}

export function getProductDiscountLogs(): ProductDiscountSaleLog[] {
  if (typeof window === "undefined") return [];
  if (cachedLogs) return cachedLogs;
  try {
    const raw = localStorage.getItem(LOG_KEY);
    cachedLogs = raw ? (JSON.parse(raw) as ProductDiscountSaleLog[]) : [];
    return cachedLogs;
  } catch {
    return [];
  }
}

export function recordProductDiscountSale(discountAmount: number, originalAmount: number): void {
  if (typeof window === "undefined" || discountAmount <= 0) return;
  const logs = getProductDiscountLogs();
  const next: ProductDiscountSaleLog[] = [
    {
      id: `pdl-${Date.now()}`,
      created_at: new Date().toISOString(),
      discountAmount: round2(discountAmount),
      originalAmount: round2(originalAmount),
    },
    ...logs.slice(0, 999),
  ];
  cachedLogs = next;
  localStorage.setItem(LOG_KEY, JSON.stringify(next));
}
