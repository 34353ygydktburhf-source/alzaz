import { discountAmount, round2 } from "@/lib/pos";

export interface CalculationExplanation {
  result: number;
  formula: string;
  details: Record<string, number>;
}

/** Sums line items or base amount with optional tax/extra and discount. */
export function calculateTotal(input: {
  items?: Array<{ price: number; quantity: number }>;
  subtotal?: number;
  discountPercent?: number;
  discountFixed?: number;
  taxPercent?: number;
}): CalculationExplanation {
  const baseSubtotal = input.items?.length
    ? round2(input.items.reduce((sum, item) => sum + item.price * item.quantity, 0))
    : round2(input.subtotal ?? 0);

  let discount = 0;
  if (input.discountPercent && input.discountPercent > 0) {
    discount = discountAmount(baseSubtotal, { mode: "percent", value: input.discountPercent });
  } else if (input.discountFixed && input.discountFixed > 0) {
    discount = discountAmount(baseSubtotal, { mode: "amount", value: input.discountFixed });
  }

  const afterDiscount = round2(Math.max(0, baseSubtotal - discount));
  const taxValue =
    input.taxPercent && input.taxPercent > 0 ? round2((afterDiscount * input.taxPercent) / 100) : 0;
  const total = round2(afterDiscount + taxValue);

  return {
    result: total,
    formula: `${baseSubtotal} - ${discount} + ${taxValue} = ${total}`,
    details: {
      subtotal: baseSubtotal,
      discount,
      afterDiscount,
      taxValue,
      total,
    },
  };
}

/** Calculates a percentage of an amount, or what percentage `part` is of `whole`. */
export function calculatePercentage(input: {
  amount: number;
  percent?: number;
  whole?: number;
}): CalculationExplanation {
  if (typeof input.percent === "number") {
    const value = round2((input.amount * input.percent) / 100);
    return {
      result: value,
      formula: `${input.amount} × ${input.percent}% = ${value}`,
      details: { amount: input.amount, percent: input.percent, value },
    };
  }

  const whole = input.whole ?? 0;
  if (whole <= 0) {
    throw new Error("القيمة الكلية يجب أن تكون أكبر من صفر لحساب النسبة المئوية.");
  }
  const percent = round2((input.amount / whole) * 100);
  return {
    result: percent,
    formula: `(${input.amount} ÷ ${whole}) × 100 = ${percent}%`,
    details: { part: input.amount, whole, percent },
  };
}

/** Calculates discount value and net price using POS discount rules. */
export function calculateDiscount(input: {
  amount: number;
  kind: "percent" | "fixed";
  value: number;
}): CalculationExplanation {
  const discount = discountAmount(input.amount, {
    mode: input.kind === "percent" ? "percent" : "amount",
    value: input.value,
  });
  const net = round2(Math.max(0, input.amount - discount));
  return {
    result: net,
    formula: `${input.amount} - ${discount} = ${net}`,
    details: {
      originalAmount: round2(input.amount),
      discountValue: discount,
      netAmount: net,
    },
  };
}

/** Calculates selling price and profit from cost and markup percentage. */
export function calculateMarkup(input: {
  cost: number;
  markupPercent: number;
}): CalculationExplanation {
  if (input.cost < 0) throw new Error("التكلفة لا يمكن أن تكون سالبة.");
  const profit = round2((input.cost * input.markupPercent) / 100);
  const sellingPrice = round2(input.cost + profit);
  return {
    result: sellingPrice,
    formula: `${input.cost} + (${input.cost} × ${input.markupPercent}%) = ${sellingPrice}`,
    details: { cost: round2(input.cost), markupPercent: input.markupPercent, profit, sellingPrice },
  };
}

/** Calculates remaining due or change to return to customer. */
export function calculateRemainingAmount(input: {
  total: number;
  paid: number;
}): CalculationExplanation {
  const diff = round2(input.total - input.paid);
  const remainingDue = diff > 0 ? diff : 0;
  const change = diff < 0 ? round2(Math.abs(diff)) : 0;
  return {
    result: remainingDue > 0 ? remainingDue : change,
    formula: `${input.total} - ${input.paid} = ${diff}`,
    details: {
      total: round2(input.total),
      paid: round2(input.paid),
      remainingDue,
      change,
    },
  };
}

/** Calculates profit and profit margin percentage from selling price and cost. */
export function calculateProfitMargin(input: {
  price: number;
  cost: number;
}): CalculationExplanation {
  if (input.price <= 0) throw new Error("سعر البيع يجب أن يكون أكبر من صفر.");
  const profit = round2(input.price - input.cost);
  const marginPercent = round2((profit / input.price) * 100);
  return {
    result: marginPercent,
    formula: `((${input.price} - ${input.cost}) ÷ ${input.price}) × 100 = ${marginPercent}%`,
    details: {
      price: round2(input.price),
      cost: round2(input.cost),
      profit,
      marginPercent,
    },
  };
}
