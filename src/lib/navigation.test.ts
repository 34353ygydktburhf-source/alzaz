import { describe, expect, it } from "vitest";

import { canAccessPath, primaryRole, visibleNav } from "./navigation";

const paths = (roles: Parameters<typeof visibleNav>[0]) =>
  visibleNav(roles).flatMap((g) => g.items.map((i) => i.to));

describe("menu by staff role", () => {
  it("cashiers see selling screens but not reports, staff or settings", () => {
    const p = paths(["cashier"]);
    expect(p).toContain("/pos");
    expect(p).not.toContain("/reports");
    expect(p).not.toContain("/employees");
    expect(p).not.toContain("/settings");
  });

  it("admins see every screen including employees & roles and settings", () => {
    const p = paths(["admin"]);
    expect(p).toContain("/employees");
    expect(p).toContain("/settings");
  });

  it("shows the highest role when a staff member has several", () => {
    expect(primaryRole(["cashier", "admin"])).toBe("admin");
  });

  it("blocks cashiers from protected routes like /reports, /products, and /settings", () => {
    expect(canAccessPath(["cashier"], "/pos")).toBe(true);
    expect(canAccessPath(["cashier"], "/dashboard")).toBe(true);
    expect(canAccessPath(["cashier"], "/reports")).toBe(false);
    expect(canAccessPath(["cashier"], "/products")).toBe(false);
    expect(canAccessPath(["cashier"], "/settings")).toBe(false);
    expect(canAccessPath(["cashier"], "/employees")).toBe(false);
    expect(canAccessPath(["admin"], "/reports")).toBe(true);
    expect(canAccessPath(["admin"], "/settings")).toBe(true);
  });
});
