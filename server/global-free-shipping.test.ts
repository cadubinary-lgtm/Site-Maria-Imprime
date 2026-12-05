import { describe, expect, it } from "vitest";
import { evaluateGlobalFreeShipping } from "../shared/global-free-shipping";

describe("frete grátis global por pedido", () => {
  const settings = {
    freeShippingEnabled: true,
    freeShippingMinOrderValue: 200,
    freeShippingMaxWeightKg: 5,
    freeShippingMaxDistanceKm: 15,
  };

  it("permanece desligado sem alterar as regras existentes", () => {
    expect(evaluateGlobalFreeShipping({ ...settings, freeShippingEnabled: false }, 500, 1, 5).eligible).toBe(false);
  });

  it("libera no limite exato de valor, peso e distância", () => {
    const result = evaluateGlobalFreeShipping(settings, 200, 5, 15);
    expect(result.eligible).toBe(true);
    expect(result.reason).toBe("eligible");
  });

  it("bloqueia o pedido inteiro quando o segundo item ultrapassa o peso", () => {
    const result = evaluateGlobalFreeShipping(settings, 300, 5.01, 10);
    expect(result.eligible).toBe(false);
    expect(result.reason).toBe("maximum_weight");
  });

  it("não concede frete grátis sem distância conhecida quando há limite de km", () => {
    const result = evaluateGlobalFreeShipping(settings, 300, 1, null);
    expect(result.eligible).toBe(false);
    expect(result.reason).toBe("distance_unknown");
  });
});
