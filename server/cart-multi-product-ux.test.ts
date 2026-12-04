import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getCartDeliveryForecast, getCartShippingDisplayLabel } from "../client/src/lib/cart-delivery-summary";
import { buildCartShippingRequest } from "../client/src/lib/cart-shipping-request";
import { getCartMotoWeightLimit, getNextQuantityShippingWarning, getShippingRuleTooltip } from "../client/src/lib/shipping-category";
import { getLocalDeliveryEligibility, DEFAULT_LOCAL_MOTO_LIMITS } from "../client/src/lib/local-delivery-eligibility";

const root = resolve(process.cwd());

describe("fluxo de múltiplos produtos no carrinho", () => {
  it("consolida a previsão pelo maior prazo de produção", () => {
    const result = getCartDeliveryForecast([
      { prazoHours: 24, forecastDate: "01/12/2026" },
      { prazoHours: 120, forecastDate: "05/12/2026" },
    ]);
    expect(result?.note).toBe("Considera o item com maior prazo de produção");
    expect(result?.label).toContain("Previsão de entrega:");
  });

  it("identifica a modalidade no resumo do frete", () => {
    expect(getCartShippingDisplayLabel("local_moto", "Entrega Local - Moto")).toBe("Moto");
    expect(getCartShippingDisplayLabel("local_car", "Entrega Local - Carro")).toBe("Carro");
    expect(getCartShippingDisplayLabel("retirada", "Retirar na Loja")).toBe("Retirar na Loja");
  });

  it("mostra previsão individual quando a modalidade é retirada", () => {
    const result = getCartDeliveryForecast([
      { prazoHours: 24, forecastDate: "01/12/2026" },
      { prazoHours: 72, forecastDate: "03/12/2026" },
    ], 0, "retirada", "Retirar na Loja");
    expect(result?.label).toBe("Conforme prazo individual de cada item");
    expect(result?.note).toContain("Datas individuais");
  });

  it("recalcula a data com o prazo atual mesmo quando o item tem snapshot antigo", () => {
    const result = getCartDeliveryForecast([
      { prazoHours: 120, forecastDate: "29/11/2026" },
    ], 0, "local_moto", "Entrega Local - Moto");
    expect(result?.note).toBe("5d produção + entrega no mesmo dia");
    expect(result?.label).toContain("Previsão de entrega:");
    expect(result?.label).not.toContain("29/11");
  });

  it("usa o menor limite de peso de MOTO configurado nos produtos do carrinho", () => {
    expect(getCartMotoWeightLimit([
      { motoMaxWeightKg: 5 },
      { motoMaxWeightKg: 10 },
    ], { maxWeightKg: 10, maxWidthCm: 100, maxHeightCm: 100, maxLengthCm: 100, maxCartItems: 1 })).toBe(5);
  });

  it("alerta antes de uma unidade subir Moto para Carro", () => {
    const warning = getNextQuantityShippingWarning([
      { id: 1, quantity: 1, shippingMethod: "local_moto", shippingLabel: "Entrega Local - Moto", shippingWeight: 1, productWeight: 1, productWidth: 50, productHeight: 50, productLength: 10, motoMaxCartItems: 1, carMaxWeightKg: 10 },
    ], 1, { maxWeightKg: 10, maxWidthCm: 100, maxHeightCm: 100, maxLengthCm: 100, maxCartItems: 1 });
    expect(warning).toContain("Moto para Carro");
  });

  it("não exibe alerta preventivo quando o frete efetivo já é transportadora", () => {
    const warning = getNextQuantityShippingWarning([
      { id: 1, quantity: 15, shippingMethod: "local_car", shippingLabel: "Entrega Local - Carro", shippingWeight: 0.5, productWeight: 0.5, productWidth: 100, productHeight: 100, productLength: 10, motoMaxWeightKg: 5, carMaxWeightKg: 8 },
    ], 1, { maxWeightKg: 5, maxWidthCm: 150, maxHeightCm: 500, maxLengthCm: 100, maxCartItems: 10 }, "buslog", "BUSLOG — Previsão: até 3 dias úteis");
    expect(warning).toBeNull();
  });

  it("não exibe alerta futuro quando a MOTO atual já foi ultrapassada", () => {
    const items = [
      { id: 1, quantity: 4, shippingMethod: "local_moto", shippingLabel: "Entrega Local - Moto", shippingWeight: 1.375, productWeight: 1.375, productWidth: 50, productHeight: 50, productLength: 10, motoMaxWeightKg: 5, carMaxWeightKg: 8, motoMaxCartItems: 10 },
    ];
    expect(getNextQuantityShippingWarning(items, 1, { maxWeightKg: 5, maxWidthCm: 150, maxHeightCm: 500, maxLengthCm: 100, maxCartItems: 10 })).toBeNull();
    const eligibility = getLocalDeliveryEligibility({
      totalWeightKg: 5.5,
      dimensionsCm: [50, 50, 10],
      limits: { maxWeightKg: 5, maxWidthCm: 150, maxHeightCm: 500, maxLengthCm: 100, maxCartItems: 10 },
      items: [{ quantity: 4, totalWeightKg: 5.5, dimensionsCm: [50, 50, 10], limits: { maxWeightKg: 5, maxWidthCm: 150, maxHeightCm: 500, maxLengthCm: 100, maxCartItems: 10 }, carMaxWeightKg: 8 }],
    });
    expect(eligibility.motoEligible).toBe(false);
    expect(eligibility.carEligible).toBe(true);
  });

  it("descreve o frete com peso, dimensão máxima e quantidade", () => {
    const tooltip = getShippingRuleTooltip([
      { quantity: 2, shippingWeight: 1, productWidth: 50, productHeight: 80, productLength: 10, calculationType: "m2" },
    ], "local_moto", "Entrega Local - Moto");
    expect(tooltip).toContain("peso total de 2,00 kg");
    expect(tooltip).toContain("50 × 80 cm");
    expect(tooltip).toContain("2 item(ns)");
  });

  it("mantém a entrega do produto oculta e usa modal dedicado no painel", () => {
    const product = readFileSync(resolve(root, "client/src/pages/ecommerce/ProductDetail.tsx"), "utf8");
    const side = readFileSync(resolve(root, "client/src/components/CartSidePanel.tsx"), "utf8");
    expect(product).toContain("hasActiveCartShipping");
    expect(product).not.toContain("maria:edit-cart-shipping");
    expect(side).toContain("CartShippingChangeModal");
    expect(side).toContain("Alterar forma de envio");
  });

  it("mantém a edição de frete também no carrinho completo", () => {
    const cart = readFileSync(resolve(root, "client/src/pages/ecommerce/CartPage.tsx"), "utf8");
    expect(cart).toContain("CartShippingChangeModal");
    expect(cart).toContain("Alterar forma de envio");
    expect(cart).toContain("setAvailableShippingQuotes(quotes)");
    expect(cart).toContain("const eligibility = getLocalDeliveryEligibility");
    expect(cart).toContain("getCartDeliveryForecast");
  });

  it("recota o pacote completo antes de persistir a troca iniciada no produto", () => {
    const request = buildCartShippingRequest([
      { quantity: 1, shippingWeight: 2, productWidth: 100, productHeight: 100, productLength: 10 },
      { quantity: 2, shippingWeight: 3, productWidth: 40, productHeight: 30, productLength: 20 },
    ], "28930000");
    expect(request.weight).toBe(8);
    expect(request.itemCount).toBe(3);

    const product = readFileSync(resolve(root, "client/src/pages/ecommerce/ProductDetail.tsx"), "utf8");
    expect(product).toContain("const request = buildCartShippingRequest(cart, destinationCep");
    expect(product).toContain("const consolidated = quotes.find");
  });

  it("não usa o limite de itens do Cartão para bloquear uma Lona diferente", () => {
    const eligibility = getLocalDeliveryEligibility({
      totalWeightKg: 2.5,
      dimensionsCm: [100, 300, 40],
      itemCount: 2,
      limits: { ...DEFAULT_LOCAL_MOTO_LIMITS, maxWidthCm: 150, maxHeightCm: 500 },
      items: [
        {
          quantity: 1,
          totalWeightKg: 1.5,
          dimensionsCm: [100, 300, 40],
          limits: { maxWeightKg: 5, maxWidthCm: 150, maxHeightCm: 500, maxLengthCm: 100, maxCartItems: 5 },
        },
        {
          quantity: 1,
          totalWeightKg: 1,
          dimensionsCm: [10, 10, 10],
          limits: { maxWeightKg: 5, maxWidthCm: 150, maxHeightCm: 500, maxLengthCm: 100, maxCartItems: 1 },
        },
      ],
    });
    expect(eligibility.motoEligible).toBe(true);
    expect(eligibility.carEligible).toBe(true);

    const overCardLimit = getLocalDeliveryEligibility({
      totalWeightKg: 3.5,
      dimensionsCm: [100, 300, 40],
      limits: DEFAULT_LOCAL_MOTO_LIMITS,
      items: [
        {
          quantity: 1,
          totalWeightKg: 1.5,
          dimensionsCm: [100, 300, 40],
          limits: { maxCartItems: 5 },
        },
        {
          quantity: 2,
          totalWeightKg: 2,
          dimensionsCm: [10, 10, 10],
          limits: { maxCartItems: 1 },
        },
      ],
    });
    expect(overCardLimit.motoEligible).toBe(false);
  });
});
