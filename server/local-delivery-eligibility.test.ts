import { describe, expect, it } from "vitest";
import { canUseLocalMoto, getLocalMotoRestrictionReason, parseCustomDimensionsCm } from "../client/src/lib/local-delivery-eligibility";

describe("local delivery moto eligibility", () => {
  it("allows moto for a single small product", () => {
    expect(canUseLocalMoto({ allowMotoExpress: true, totalWeightKg: 2, dimensionsCm: [30, 40, 50], itemCount: 1 })).toBe(true);
  });

  it("blocks moto when the product is configured as car only", () => {
    expect(getLocalMotoRestrictionReason({ allowMotoExpress: false, totalWeightKg: 1, dimensionsCm: [30, 40, 50], itemCount: 1 })).toContain("somente entrega por Carro");
  });

  it("blocks moto over the weight or dimension limits", () => {
    expect(getLocalMotoRestrictionReason({ allowMotoExpress: true, totalWeightKg: 10.01, dimensionsCm: [30, 40, 50], itemCount: 1 })).toContain("10 kg");
    expect(getLocalMotoRestrictionReason({ allowMotoExpress: true, totalWeightKg: 1, dimensionsCm: [101, 40, 50], itemCount: 1 })).toContain("1 metro");
  });

  it("blocks moto for carts with two line items", () => {
    expect(getLocalMotoRestrictionReason({ allowMotoExpress: true, totalWeightKg: 2, dimensionsCm: [30, 40, 50], itemCount: 2 })).toContain("apenas 1 item");
  });

  it("uses saved limits instead of fixed values", () => {
    const limits = { maxWeightKg: 3, maxWidthCm: 80, maxHeightCm: 90, maxLengthCm: 120, maxCartItems: 2 };
    expect(canUseLocalMoto({ allowMotoExpress: true, totalWeightKg: 3, dimensionsCm: [80, 90, 120], itemCount: 2, limits })).toBe(true);
    expect(getLocalMotoRestrictionReason({ allowMotoExpress: true, totalWeightKg: 3.01, dimensionsCm: [80, 90, 120], itemCount: 1, limits })).toContain("3 kg");
    expect(getLocalMotoRestrictionReason({ allowMotoExpress: true, totalWeightKg: 1, dimensionsCm: [81, 90, 120], itemCount: 1, limits })).toContain("dimensões máximas");
    expect(getLocalMotoRestrictionReason({ allowMotoExpress: true, totalWeightKg: 3, dimensionsCm: [80, 90, 120], itemCount: 3, limits })).toContain("até 2 itens");
  });

  it("applies the strictest product-specific limits to a multi-item cart", () => {
    expect(getLocalMotoRestrictionReason({
      totalWeightKg: 4,
      dimensionsCm: [80, 80, 80],
      itemCount: 1,
      limits: { maxWeightKg: 10, maxWidthCm: 100, maxHeightCm: 100, maxLengthCm: 100, maxCartItems: 3 },
      items: [{
        allowMotoExpress: true,
        totalWeightKg: 4,
        dimensionsCm: [80, 80, 80],
        limits: { maxWeightKg: 3, maxWidthCm: 100, maxHeightCm: 100, maxLengthCm: 100, maxCartItems: 1 },
      }],
    })).toContain("3 kg");
  });

  it("parses product dimensions in meters into centimeters", () => {
    expect(parseCustomDimensionsCm("1,20 x 0,80 m")).toEqual([120, 80]);
    expect(parseCustomDimensionsCm("120 x 80 cm")).toBeNull();
  });
});
