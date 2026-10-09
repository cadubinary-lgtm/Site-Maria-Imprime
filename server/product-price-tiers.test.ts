import { describe, expect, it } from "vitest";
import { getNextTierMessage, resolveTierPrice } from "./product-price-tiers";

describe("product price tiers", () => {
  const tiers = [
    { minQuantity: 100, maxQuantity: 499, unitPrice: "0.50" },
    { minQuantity: 500, maxQuantity: 999, unitPrice: "0.35" },
    { minQuantity: 1000, maxQuantity: null, unitPrice: "0.20" },
  ];

  it("resolves the active unit price by quantity", () => {
    expect(resolveTierPrice(tiers, 1)).toBeNull();
    expect(resolveTierPrice(tiers, 300)).toBe(0.5);
    expect(resolveTierPrice(tiers, 1000)).toBe(0.2);
  });

  it("returns the incentive for the next tier", () => {
    expect(getNextTierMessage(tiers, 300)).toContain("Adicione mais 200 unidades");
    expect(getNextTierMessage(tiers, 1000)).toBeNull();
  });
});
