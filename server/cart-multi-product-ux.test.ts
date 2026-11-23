import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getCartDeliveryForecast, getCartShippingDisplayLabel } from "../client/src/lib/cart-delivery-summary";
import { buildCartShippingRequest } from "../client/src/lib/cart-shipping-request";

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
    expect(cart).toContain("Opções de entrega");
    expect(cart).toContain("Retirar na Loja");
    expect(cart).toContain("availableShippingQuotes.filter");
    expect(cart).toContain("setAvailableShippingQuotes(quotes)");
    expect(cart).toContain("const quotes = hasEligibleLocal");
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
});
