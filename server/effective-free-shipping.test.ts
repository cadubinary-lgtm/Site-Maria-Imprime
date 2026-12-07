import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { deliveryStateFromAddress, getEffectiveFreeShipping, resolvedShippingDistance, type PricedShippingQuote } from "../client/src/lib/effective-free-shipping";

const rule = { localEnabled: true, local: [{ minDistanceKm: 1, maxDistanceKm: 15, minOrderValue: 180, maxWeightKg: 5 }] };
const moto: PricedShippingQuote = { id: "local_moto", name: "MOTO", price: 15, isFixed: true, fixedType: "local" };
const discountedMoto: PricedShippingQuote = { ...moto, price: 0, originalPrice: 15, freeShippingApplied: true };
const input = { ruleValues: [rule], subtotal: 180, weightKg: 1.5, distanceKm: 3, shippingMethod: "local_moto", shippingLabel: "MOTO", quote: moto };

describe("custo efetivo do frete grátis, sem mudar regras de modalidade", () => {
  it("regressão do print: R$180 + Moto R$15 passa a total R$180", () => {
    const result = getEffectiveFreeShipping(input);
    expect(result).toEqual({ eligible: true, originalPrice: 15, price: 0 });
    expect(input.subtotal + result.price).toBe(180);
  });

  it("preserva o preço riscado mesmo quando o servidor já retornou zero", () => {
    expect(getEffectiveFreeShipping({ ...input, quote: discountedMoto })).toEqual({ eligible: true, originalPrice: 15, price: 0 });
    expect(discountedMoto).toMatchObject({ price: 0, originalPrice: 15 });
  });

  it.each([179.99, 180, 179.99, 180])("reage ao subtotal %s sem perder o preço pago original", subtotal => {
    expect(getEffectiveFreeShipping({ ...input, subtotal, quote: discountedMoto }).price).toBe(subtotal >= 180 ? 0 : 15);
  });

  it.each([5, 5.01, 4.5])("reage ao peso %s e restaura o benefício quando volta ao limite", weightKg => {
    expect(getEffectiveFreeShipping({ ...input, weightKg, quote: discountedMoto }).price).toBe(weightKg <= 5 ? 0 : 15);
  });

  it("retira o benefício ao incluir item sem regra, mesmo mantendo subtotal e peso válidos", () => {
    expect(getEffectiveFreeShipping({ ...input, ruleValues: [rule, null], quote: discountedMoto })).toMatchObject({ eligible: false, price: 15 });
  });

  it("exige que a faixa de TODOS os produtos corresponda à distância e aos limites", () => {
    const other = { ...rule, local: [{ ...rule.local[0], minOrderValue: 300 }] };
    expect(getEffectiveFreeShipping({ ...input, ruleValues: [rule, other], quote: discountedMoto }).price).toBe(15);
    expect(getEffectiveFreeShipping({ ...input, subtotal: 300, ruleValues: [rule, other], quote: discountedMoto }).price).toBe(0);
  });

  it.each([null, undefined, NaN, 0, 16])("não concede frete local com distância fora da regra: %s", distanceKm => {
    expect(getEffectiveFreeShipping({ ...input, distanceKm, quote: discountedMoto }).price).toBe(15);
  });

  it("preserva o custo da Carro, sem reutilizar preço da Moto", () => {
    const car = { id: "local_carro", name: "CARRO", price: 0, originalPrice: 35, freeShippingApplied: true };
    expect(getEffectiveFreeShipping({ ...input, shippingMethod: car.id, shippingLabel: car.name, quote: car, weightKg: 6 })).toMatchObject({ originalPrice: 35, price: 35 });
    expect(getEffectiveFreeShipping({ ...input, shippingMethod: car.id, shippingLabel: car.name, quote: car, weightKg: 4 })).toMatchObject({ originalPrice: 35, price: 0 });
  });

  it("retirada mantém preço e desconto próprios", () => {
    expect(getEffectiveFreeShipping({ ...input, shippingMethod: "retirada", shippingLabel: "Retirar na Loja", quote: { id: "retirada", price: -15 } })).toMatchObject({ eligible: false, price: -15 });
  });

  it("transportadora econômica é grátis na UF elegível e SEDEX permanece pago", () => {
    const pac = { id: "pac", name: "PAC", price: 20 };
    const sedex = { id: "sedex", name: "SEDEX", price: 35 };
    const base = { ruleValues: [{ carriersEnabled: true, carriers: [{ state: "RJ", minOrderValue: 180, maxWeightKg: 5 }] }], subtotal: 180, weightKg: 2, state: "RJ", quotes: [pac, sedex] };
    expect(getEffectiveFreeShipping({ ...base, quote: pac, shippingMethod: "pac", shippingLabel: "PAC" })).toMatchObject({ eligible: true, price: 0 });
    expect(getEffectiveFreeShipping({ ...base, quote: sedex, shippingMethod: "sedex", shippingLabel: "SEDEX" })).toMatchObject({ eligible: false, price: 35 });
    expect(getEffectiveFreeShipping({ ...base, state: "SP", quote: pac, shippingMethod: "pac" }).price).toBe(20);
  });

  it("não inventa preço original quando a cotação já era legitimamente grátis", () => {
    expect(getEffectiveFreeShipping({ ...input, quote: { ...moto, price: 0, originalPrice: 0 } })).toMatchObject({ price: 0, originalPrice: 0 });
  });

  it("recupera UF de JSON, objeto, endereço formatado e snapshot", () => {
    expect(deliveryStateFromAddress('{"state":"rj"}')).toBe("RJ");
    expect(deliveryStateFromAddress({ uf: "sp" })).toBe("SP");
    expect(deliveryStateFromAddress("Rua A, 21, Cabo Frio/RJ — Ref: loja")).toBe("RJ");
    expect(deliveryStateFromAddress(null, "RJ")).toBe("RJ");
    expect(deliveryStateFromAddress(null)).toBe("");
  });

  it("não converte null, undefined ou vazio em zero km", () => {
    expect([null, undefined, "", NaN].map(resolvedShippingDistance)).toEqual([null, null, null, null]);
    expect(resolvedShippingDistance(0)).toBe(0);
    expect(resolvedShippingDistance("2.5")).toBe(2.5);
  });
});

it("regra desativada não reaproveita gratuidade local de uma cotação anterior", () => {
  expect(getEffectiveFreeShipping({ ...input, ruleValues: [{}], quote: discountedMoto })).toMatchObject({ eligible: false, price: 15 });
});

it("mantém frete global já autorizado, mas retira o benefício ao incluir item não liberado", () => {
  const quote = { ...discountedMoto, globalFreeShippingApplied: true };
  expect(getEffectiveFreeShipping({ ...input, ruleValues: [{}], quote })).toMatchObject({ eligible: true, price: 0 });
  expect(getEffectiveFreeShipping({ ...input, ruleValues: [{}], quote, allProductsGlobalFreeShippingEligible: false })).toMatchObject({ eligible: false, price: 15 });
});

it("os quatro fluxos usam o custo efetivo e o Checkout envia esse valor no pedido", () => {
  for (const path of ["client/src/components/CartSidePanel.tsx", "client/src/pages/ecommerce/CartPage.tsx", "client/src/pages/ecommerce/CheckoutPage.tsx", "client/src/pages/ecommerce/ProductDetail.tsx"]) {
    expect(readFileSync(path, "utf8")).toContain("getEffectiveFreeShipping({");
  }
  const checkout = readFileSync("client/src/pages/ecommerce/CheckoutPage.tsx", "utf8");
  expect(checkout).toContain("const fretePrice = shippingApplication.price;");
  expect(checkout).toContain("selectedShippingPrice: fretePrice");
  expect(checkout).toContain("const totalPrice = subtotal + fretePrice;");
});


describe("reavaliação imediata dos limites globais, sem depender de nova cotação", () => {
  const globalFreeShipping = { enabled: true, eligible: true, reason: "eligible" as const, minOrderValue: 180, maxWeightKg: 5, maxDistanceKm: 15, subtotal: 180, weightKg: 1.5, distanceKm: 3 };
  const quote = { ...discountedMoto, globalFreeShippingApplied: true, globalFreeShipping };
  const base = { ...input, ruleValues: [{}], quote };
  it("zera o custo somente quando valor, peso, distância e itens continuam elegíveis", () => {
    expect(getEffectiveFreeShipping(base)).toEqual({ eligible: true, price: 0, originalPrice: 15 });
    expect(getEffectiveFreeShipping({ ...base, subtotal: 179 })).toMatchObject({ eligible: false, price: 15 });
    expect(getEffectiveFreeShipping({ ...base, weightKg: 5.5 })).toMatchObject({ eligible: false, price: 15 });
    expect(getEffectiveFreeShipping({ ...base, distanceKm: 16 })).toMatchObject({ eligible: false, price: 15 });
    expect(getEffectiveFreeShipping({ ...base, allProductsGlobalFreeShippingEligible: false })).toMatchObject({ eligible: false, price: 15 });
    expect(getEffectiveFreeShipping({ ...base, weightKg: 4.5 })).toMatchObject({ eligible: true, price: 0 });
  });
  it("recupera os metadados da mesma modalidade mesmo se o seletor só mantiver ID e preço", () => {
    expect(getEffectiveFreeShipping({ ...base, quote: { id: moto.id, price: 0 }, quotes: [quote], weightKg: 6 })).toEqual({ eligible: false, price: 15, originalPrice: 15 });
  });
  it("global não torna SEDEX grátis quando PAC é a opção econômica", () => {
    const pac = { id: "pac", name: "PAC", price: 20, globalFreeShipping };
    const sedex = { id: "sedex", name: "SEDEX", price: 35, globalFreeShipping };
    const carrierInput = { ...base, shippingMethod: "sedex", shippingLabel: "SEDEX", quotes: [pac, sedex], quote: sedex };
    expect(getEffectiveFreeShipping(carrierInput)).toMatchObject({ eligible: false, price: 35 });
    expect(getEffectiveFreeShipping({ ...carrierInput, shippingMethod: "pac", shippingLabel: "PAC", quote: pac })).toMatchObject({ eligible: true, price: 0 });
  });
});
