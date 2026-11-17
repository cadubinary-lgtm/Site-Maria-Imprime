import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd());
const sidePanel = readFileSync(resolve(root, "client/src/components/CartSidePanel.tsx"), "utf8");
const cartPage = readFileSync(resolve(root, "client/src/pages/ecommerce/CartPage.tsx"), "utf8");
const cartRequest = readFileSync(resolve(root, "client/src/lib/cart-shipping-request.ts"), "utf8");
const db = readFileSync(resolve(root, "server/db.ts"), "utf8");

describe("regras do carrinho lateral e frete único", () => {
  it("mantém o resumo do painel sem distância ou link de mapa", () => {
    expect(sidePanel).not.toContain("Distância estimada:");
    expect(sidePanel).not.toContain("Abrir mapa para marcar localização");
    expect(sidePanel).toContain("<span>Frete</span>");
    expect(sidePanel).toContain("<span>Total</span>");
  });

  it("calcula itemCount pela quantidade total do carrinho", () => {
    expect(cartRequest).toContain("items.reduce((sum, item) => sum + Math.max(0, Number(item.quantity) || 0), 0)");
  });

  it("preserva a modalidade já escolhida quando um novo item entra no carrinho", () => {
    expect(db).toContain("SELECT shippingMethod, shippingPrice, shippingLabel");
    expect(db).toContain("shippingMethod = existingShipping.shippingMethod");
    expect(db).toContain("${shippingMethod}, ${shippingPrice}, ${shippingLabel}");
  });

  it("recalcula o preço da modalidade única também para transportadoras", () => {
    expect(sidePanel).toContain("const matchingQuote = quotes.find");
    expect(cartPage).toContain("const matchingQuote = quotes.find");
    expect(cartPage).toContain("matchingLabel === first.shippingLabel");
  });

  it("permite a restauração automática da Moto quando a restrição deixa de existir", () => {
    expect(sidePanel).toContain("autoMotoFallbackRef.current");
    expect(sidePanel).toContain("!restrictionReason && currentIsCar");
  });
});
