export type StockStatus = "out" | "low" | "ok";

/** Out when nothing is left, low when at or below the alert level. */
export function stockStatus(stock: number, minStock: number): StockStatus {
  if (stock <= 0) return "out";
  if (stock <= minStock) return "low";
  return "ok";
}

export const stockStatusLabel: Record<StockStatus, string> = {
  out: "نفد",
  low: "منخفض",
  ok: "متوفر",
};

export const movementLabel = { in: "إدخال", out: "صرف", adjust: "جرد / تسوية" } as const;
export type MovementType = keyof typeof movementLabel;
