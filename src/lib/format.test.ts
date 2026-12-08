import { describe, expect, it } from "vitest";

import { formatDate, formatMoney, formatNumber } from "./format";

describe("money format", () => {
  it("shows Egyptian pounds after the amount with two decimals", () => {
    expect(formatMoney(1250.5)).toBe("1,250.50 ج.م");
  });

  it("uses Western digits, never Arabic-Indic digits", () => {
    expect(formatMoney(987654.321)).not.toMatch(/[٠-٩]/);
    expect(formatDate(new Date(2026, 10, 20))).not.toMatch(/[٠-٩]/);
    expect(formatDate(new Date(2026, 10, 20))).toContain("2026");
  });

  it("keeps the minus sign for refunds", () => {
    expect(formatMoney(-40)).toBe("-40.00 ج.م");
  });

  it("formats whole quantities with thousands separators", () => {
    expect(formatNumber(12500)).toBe("12,500");
  });
});
