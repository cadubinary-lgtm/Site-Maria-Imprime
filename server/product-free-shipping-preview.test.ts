import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildProductShippingPreviewItems } from "../client/src/lib/product-shipping-preview";
import { buildCartShippingRequest } from "../client/src/lib/cart-shipping-request";
import { findLocalFreeShippingRule, normalizeFreeShippingRules } from "../shared/free-shipping-rules";

const ruleValue = { localEnabled: true, local: [{ minDistanceKm: 1, maxDistanceKm: 15, minOrderValue: 100, maxWeightKg: 5 }] };
const rules = normalizeFreeShippingRules(ruleValue);
const item = (id: number, priceAtCart: number, shippingWeight: number, quantity = 1) => ({
  id, productId: 3030001, quantity, priceAtCart, shippingWeight, productWeight: shippingWeight,
  customDimensions: "1x2m", productWidth: 15, productHeight: 15, productLength: 90,
  freeShippingRules: JSON.stringify(ruleValue),
});
const subtotal = (items: ReturnType<typeof item>[]) => items.reduce((sum, current) => sum + current.priceAtCart * current.quantity, 0);

describe("prévia real dos dados enviados para frete grátis", () => {
  it("soma o valor do novo produto e libera a meta exata do pedido", () => {
    const combined = buildProductShippingPreviewItems([item(1, 60, 0.5)], item(-1, 40, 0.5));
    const request = buildCartShippingRequest(combined, "28907090");
    expect(subtotal(combined)).toBe(100);
    expect(findLocalFreeShippingRule(rules, 2.527, subtotal(combined), request.weight)).toBeDefined();
  });

  it("multiplica peso unitário e quantidade somente uma vez", () => {
    const combined = buildProductShippingPreviewItems([item(1, 60, 0.5)], item(-1, 60, 1, 3));
    expect(buildCartShippingRequest(combined, "28907090")).toMatchObject({ weight: 3.5, itemCount: 4 });
    expect(subtotal(combined)).toBe(240);
  });

  it("substitui só o ID editado, mantendo outro item do mesmo produto", () => {
    const combined = buildProductShippingPreviewItems([item(1, 60, 1), item(2, 60, 1)], item(-1, 120, 2), 1);
    expect(combined.map(current => current.id)).toEqual([2, -1]);
    expect(subtotal(combined)).toBe(180);
    expect(buildCartShippingRequest(combined, "28907090").weight).toBe(3);
  });

  it("não adiciona peso antigo da edição e aceita ID vindo da URL como string", () => {
    const combined = buildProductShippingPreviewItems([item(1, 240, 4)], item(-1, 120, 2), "1");
    const request = buildCartShippingRequest(combined, "28907090");
    expect(request.weight).toBe(2);
    expect(findLocalFreeShippingRule(rules, 2.527, subtotal(combined), request.weight)).toBeDefined();
  });

  it("recusa corretamente acima do peso, abaixo do valor e fora dos km cadastrados", () => {
    const tooHeavy = buildProductShippingPreviewItems([item(1, 60, 0.5)], item(-1, 60, 1, 5));
    expect(findLocalFreeShippingRule(rules, 2.527, subtotal(tooHeavy), buildCartShippingRequest(tooHeavy, "28907090").weight)).toBeUndefined();
    expect(findLocalFreeShippingRule(rules, 2.527, 99.99, 1)).toBeUndefined();
    expect(findLocalFreeShippingRule(rules, 0.05, 120, 1)).toBeUndefined();
    expect(findLocalFreeShippingRule(rules, 21.299, 120, 1)).toBeUndefined();
  });

  it("preserva dimensões administrativas das transportadoras e medidas locais distintas", () => {
    const combined = buildProductShippingPreviewItems([], item(-1, 240, 2));
    expect(buildCartShippingRequest(combined, "28907090")).toMatchObject({ width: 30, height: 15, length: 90 });
    expect(combined[0].customDimensions).toBe("1x2m");
  });

  it("o configurador usa o helper, preço atual, peso unitário e envia regras no payload/estado otimista", () => {
    const source = readFileSync("client/src/pages/ecommerce/ProductDetail.tsx", "utf8");
    const preview = source.slice(source.indexOf("const preview = async () =>"), source.indexOf("// ─── Add to Cart"));
    expect(preview).toContain("priceAtCart: selectedUnitPrice");
    expect(preview).toContain("shippingWeight: getShippingParams(1).weight");
    expect(preview).toContain("buildProductShippingPreviewItems(cart, currentItem, editingCartItem?.id)");
    expect(preview).toContain("quantity, selectedUnitPrice, editingCartItem?.id");
    expect(preview).toContain("previousGlobalFreeShipping && Number(selected.price ?? 0) > 0");
    const payload = source.slice(source.indexOf("const itemPayload = {"), source.indexOf("if (editingCartItem) {", source.indexOf("const itemPayload = {")));
    expect(payload).toContain("freeShippingRules: JSON.stringify(currentProductFreeShippingRules)");
    const optimistic = source.slice(source.indexOf("const optimisticItemId"), source.indexOf("let artUrls"));
    expect(optimistic).toContain("freeShippingRules: JSON.stringify(currentProductFreeShippingRules)");
  });
});
