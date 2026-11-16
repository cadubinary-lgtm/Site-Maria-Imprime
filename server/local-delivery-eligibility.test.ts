import { describe, expect, it } from "vitest";
import { canUseLocalMoto, getLocalMotoRestrictionReason } from "../client/src/lib/local-delivery-eligibility";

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
    expect(getLocalMotoRestrictionReason({ allowMotoExpress: true, totalWeightKg: 1, dimensionsCm: [80, 90, 120], itemCount: 3, limits })).toContain("até 2 itens");
  });
});
