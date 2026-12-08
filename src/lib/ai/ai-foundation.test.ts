import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { getLensActionsForTarget, livEntityProps, resolveLensTarget } from "@/lib/ai/lens";
import {
  canExecuteAiTool,
  getPermittedAiCapabilities,
  isAiContextStale,
  sanitizeContextForRole,
} from "@/lib/ai/permissions";
import { AI_TOOL_CATALOG } from "@/lib/ai/registry";
import type { AiApplicationContext } from "@/lib/ai/types";

describe("LIV AI Phase 2 Foundation", () => {
  it("enforces existing RBAC permissions for AI tools", () => {
    const viewReportsTool = AI_TOOL_CATALOG.find((t) => t.name === "get_financial_summary");
    expect(viewReportsTool).toBeDefined();
    expect(canExecuteAiTool(["cashier"], viewReportsTool!)).toBe(false);
    expect(canExecuteAiTool(["admin"], viewReportsTool!)).toBe(true);
    expect(getPermittedAiCapabilities(["cashier"])).toContain("pos");
  });

  it("strips restricted report filters for unauthorized roles and detects stale context", () => {
    const ctx: AiApplicationContext = {
      route: "/reports",
      module: "reports",
      pageTitle: "التقارير المالية",
      staff: {
        id: "staff-1",
        fullName: "كاشير تجريبي",
        primaryRole: "cashier",
        roles: ["cashier"],
        permittedCapabilities: getPermittedAiCapabilities(["cashier"]),
      },
      activeSlice: {
        module: "reports",
        pageTitle: "التقارير المالية",
        filters: { period: "30d" },
        dateRange: { from: "2026-01-01", to: "2026-01-31" },
        updatedAt: 1000,
      },
      isOnline: true,
      capturedAt: 1000,
    };

    const sanitized = sanitizeContextForRole(ctx);
    expect(sanitized.activeSlice?.filters).toBeUndefined();
    expect(sanitized.activeSlice?.dateRange).toBeUndefined();
    expect(isAiContextStale(1000, 30_000, 40_000)).toBe(true);
    expect(isAiContextStale(10_000, 30_000, 20_000)).toBe(false);
  });

  it("generates safe semantic attributes and resolves cached Lens entities by role", () => {
    const attrs = livEntityProps("product", "prod-1");
    expect(attrs).toEqual({
      "data-liv-entity": "product",
      "data-liv-id": "prod-1",
    });

    const qc = new QueryClient();
    qc.setQueryData(
      ["products"],
      [
        {
          id: "prod-1",
          name: "قهوة تركي",
          price: 120,
          cost: 80,
          stock: 15,
          unit: "كجم",
          min_stock: 2,
          is_active: true,
          barcode: "12345",
          category_id: null,
        },
      ],
    );

    const cashierResolved = resolveLensTarget({ type: "product", id: "prod-1" }, qc, ["cashier"]);
    expect(cashierResolved.title).toBe("قهوة تركي");
    expect(cashierResolved.metadata.cost).toBeUndefined();

    const adminResolved = resolveLensTarget({ type: "product", id: "prod-1" }, qc, ["admin"]);
    expect(adminResolved.metadata.cost).toBe(80);

    const productActions = getLensActionsForTarget("product", ["cashier"]);
    expect(productActions.length).toBeGreaterThan(0);
  });
});
