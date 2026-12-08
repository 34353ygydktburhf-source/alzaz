import { describe, expect, it } from "vitest";

import { safeRedirectPath } from "./safe-redirect";

describe("sign-in return path", () => {
  it("returns staff to the page they were blocked from", () => {
    expect(safeRedirectPath("/products?tab=1")).toBe("/products?tab=1");
  });
  it("never sends staff to another website", () => {
    expect(safeRedirectPath("//evil.com")).toBe("/dashboard");
    expect(safeRedirectPath("https://evil.com")).toBe("/dashboard");
  });
});
