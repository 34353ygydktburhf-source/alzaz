import type { AiSemanticType } from "@/lib/ai/types";

export type LensInspectionDepth = "quick" | "standard" | "deep";
export type LensOpenBehavior = "popup" | "chat";
export type LensHighlightColor = "orange" | "blue" | "emerald";

export interface LivLensSettings {
  inspectionDepth: LensInspectionDepth;
  openBehavior: LensOpenBehavior;
  showChartsInLens: boolean;
  privacyHideCost: boolean;
  highlightColor: LensHighlightColor;
  enabledEntities: Record<AiSemanticType, boolean>;
}

export const LENS_SETTINGS_STORAGE_KEY = "liv:ai-lens-settings-v1";
export const LENS_SETTINGS_EVENT = "liv:ai-lens-settings-updated";

export const LENS_ENTITY_LABELS: Record<AiSemanticType, string> = {
  product: "المنتجات والأصناف",
  "product-price": "أسعار المنتجات والخصومات",
  "stock-quantity": "كميات المخزون والنواقص",
  invoice: "فواتير البيع",
  "invoice-item": "بنود الفواتير",
  customer: "العملاء والمديونيات",
  supplier: "الموردون والمشتريات",
  report: "التقارير المالية",
  statistic: "مؤشرات لوحة التحكم",
};

export const DEFAULT_LENS_SETTINGS: LivLensSettings = {
  inspectionDepth: "deep",
  openBehavior: "chat",
  showChartsInLens: true,
  privacyHideCost: false,
  highlightColor: "orange",
  enabledEntities: {
    product: true,
    "product-price": true,
    "stock-quantity": true,
    invoice: true,
    "invoice-item": true,
    customer: true,
    supplier: true,
    report: true,
    statistic: true,
  },
};

export function getLensSettings(): LivLensSettings {
  if (typeof window === "undefined") return DEFAULT_LENS_SETTINGS;
  try {
    const raw = localStorage.getItem(LENS_SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_LENS_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<LivLensSettings>;
    return {
      ...DEFAULT_LENS_SETTINGS,
      ...parsed,
      enabledEntities: {
        ...DEFAULT_LENS_SETTINGS.enabledEntities,
        ...(parsed.enabledEntities ?? {}),
      },
    };
  } catch {
    return DEFAULT_LENS_SETTINGS;
  }
}

export function saveLensSettings(next: LivLensSettings): LivLensSettings {
  const normalized: LivLensSettings = {
    ...DEFAULT_LENS_SETTINGS,
    ...next,
    enabledEntities: {
      ...DEFAULT_LENS_SETTINGS.enabledEntities,
      ...next.enabledEntities,
    },
  };
  if (typeof window !== "undefined") {
    localStorage.setItem(LENS_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new CustomEvent(LENS_SETTINGS_EVENT, { detail: normalized }));
  }
  return normalized;
}

export function resetLensSettings(): LivLensSettings {
  return saveLensSettings(DEFAULT_LENS_SETTINGS);
}
