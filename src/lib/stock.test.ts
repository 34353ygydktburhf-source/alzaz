import { describe, expect, it } from "vitest";
import { stockStatus } from "./stock";

describe("stockStatus", () => {
  it("is out at zero", () => expect(stockStatus(0, 5)).toBe("out"));
  it("is low at the alert level", () => expect(stockStatus(5, 5)).toBe("low"));
  it("is ok above the alert level", () => expect(stockStatus(6, 5)).toBe("ok"));
});
