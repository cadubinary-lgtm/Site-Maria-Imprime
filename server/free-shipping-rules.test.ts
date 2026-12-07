import { describe, expect, it } from "vitest";
import { chooseCheapestShippingOption, evaluateFreeShippingApplication, findCarrierFreeShippingRule, findLocalFreeShippingRule, getFreeShippingProgressTarget, normalizeFreeShippingRules, shouldResolveDistanceForFreeShipping, validateFreeShippingRules } from "../shared/free-shipping-rules";

describe("frete grátis condicional por produto", () => {
  it("normaliza JSON legado e preserva desconto opcional", () => {
    const rules = normalizeFreeShippingRules(JSON.stringify({ localEnabled: true, local: [{ minKm: 0, maxKm: 15, minOrderValue: 200, maxWeightKg: 5, pickupDiscount: 15 }] }));
    expect(rules.localEnabled).toBe(true);
    expect(rules.local[0]).toMatchObject({ minDistanceKm: 0, maxDistanceKm: 15, pickupDiscount: 15 });
  });

  it("faz matching local por distância, subtotal e peso com limite inclusivo", () => {
    const rules = normalizeFreeShippingRules({ localEnabled: true, local: [{ minDistanceKm: 0, maxDistanceKm: 15, minOrderValue: 200, maxWeightKg: 5 }] });
    expect(findLocalFreeShippingRule(rules, 15, 200, 5)).toBeDefined();
    expect(findLocalFreeShippingRule(rules, 15.01, 200, 5)).toBeUndefined();
    expect(findLocalFreeShippingRule(rules, 15, 199.99, 5)).toBeUndefined();
  });

  it("aplica frete grátis efetivo na Moto quando a regra atende", () => {
    const result = evaluateFreeShippingApplication({
      ruleValues: [{ localEnabled: true, local: [{ minDistanceKm: 0, maxDistanceKm: 15, minOrderValue: 180, maxWeightKg: 5 }] }],
      subtotal: 180,
      weightKg: 2,
      distanceKm: 3,
      shippingMethod: "moto",
      shippingLabel: "MOTO",
    });
    expect(result).toMatchObject({ eligible: true, kind: "local" });
  });

  it("não aplica frete grátis local acima do peso ou com item não elegível", () => {
    const rule = { localEnabled: true, local: [{ minDistanceKm: 0, maxDistanceKm: 15, minOrderValue: 180, maxWeightKg: 5 }] };
    expect(evaluateFreeShippingApplication({ ruleValues: [rule], subtotal: 180, weightKg: 5.01, distanceKm: 3, shippingMethod: "moto" }).eligible).toBe(false);
    expect(evaluateFreeShippingApplication({ ruleValues: [rule, { localEnabled: false, local: [] }], subtotal: 180, weightKg: 2, distanceKm: 3, shippingMethod: "moto" }).eligible).toBe(false);
  });

  it("aplica frete grátis à transportadora elegível pela UF", () => {
    const result = evaluateFreeShippingApplication({
      ruleValues: [{ carriersEnabled: true, carriers: [{ state: "RJ", minOrderValue: 300, maxWeightKg: 10 }] }],
      subtotal: 300,
      weightKg: 4,
      state: "RJ",
      shippingMethod: "pac",
      shippingLabel: "PAC",
      carrierIsCheapest: true,
    });
    expect(result).toMatchObject({ eligible: true, kind: "carrier" });
  });

  it("resolve distância para frete grátis por km mesmo quando o CEP já bateu uma faixa local", () => {
    expect(shouldResolveDistanceForFreeShipping(true, false, [
      { localEnabled: true, local: [{ minDistanceKm: 0, maxDistanceKm: 15, minOrderValue: 200, maxWeightKg: 5 }] },
    ])).toBe(true);
    expect(shouldResolveDistanceForFreeShipping(true, false, [
      { localEnabled: false, local: [] },
    ])).toBe(false);
  });

  it("faz matching de transportadora por UF, subtotal e peso", () => {
    const rules = normalizeFreeShippingRules({ carriersEnabled: true, carriers: [{ state: "rj", minOrderValue: 300, maxWeightKg: 10 }] });
    expect(findCarrierFreeShippingRule(rules, "RJ", 300, 10)).toBeDefined();
    expect(findCarrierFreeShippingRule(rules, "SP", 300, 10)).toBeUndefined();
  });

  it("seleciona a opção econômica sem confundir modalidade expressa", () => {
    const selected = chooseCheapestShippingOption([{ name: "SEDEX", price: 35 }, { name: "PAC", price: 20 }]);
    expect(selected.name).toBe("PAC");
  });

  it("rejeita faixas locais sobrepostas e UF duplicada", () => {
    expect(() => validateFreeShippingRules({ local: [
      { minDistanceKm: 0, maxDistanceKm: 15 },
      { minDistanceKm: 14, maxDistanceKm: 30 },
    ] })).toThrow("sobrepor");
    expect(() => validateFreeShippingRules({ carriers: [
      { state: "RJ" },
      { state: "rj" },
    ] })).toThrow("RJ");
  });

  it("permite frete de transportadora somente quando todos os itens atendem", () => {
    const rule = { carriersEnabled: true, carriers: [{ state: "RJ", minOrderValue: 300, maxWeightKg: 5 }] };
    const items = [normalizeFreeShippingRules(rule), normalizeFreeShippingRules(rule)];
    expect(items.every(item => !!findCarrierFreeShippingRule(item, "RJ", 300, 5))).toBe(true);
    expect(items.every(item => !!findCarrierFreeShippingRule(item, "RJ", 300, 5.01))).toBe(false);
  });

  it("calcula o restante para a menor meta de frete grátis", () => {
    const progress = getFreeShippingProgressTarget([
      { localEnabled: true, local: [{ minDistanceKm: 0, maxDistanceKm: 30, minOrderValue: 200, maxWeightKg: 10 }] },
      { localEnabled: true, local: [{ minDistanceKm: 0, maxDistanceKm: 30, minOrderValue: 300, maxWeightKg: 10 }] },
    ], 150, 2, 10);
    expect(progress).toMatchObject({ target: 300, remaining: 150, progress: 50, reached: false });
  });
});
