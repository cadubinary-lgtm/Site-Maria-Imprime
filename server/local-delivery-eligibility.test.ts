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
});
