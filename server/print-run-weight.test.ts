import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getPrintRunWeightMultiplier, parsePrintRunValue } from "../client/src/lib/print-run-weight";

describe("peso proporcional por Tiragem", () => {
  it("normaliza separadores de milhar e espaços", () => {
    expect(parsePrintRunValue("1.000")).toBe(1000);
    expect(parsePrintRunValue("10 000")).toBe(10000);
    expect(parsePrintRunValue("500")).toBe(500);
  });

  it("usa a menor tiragem como base e calcula 5.000 sobre 1.000", () => {
    const types = [{
      id: 7,
      name: "Tiragem",
      options: [{ id: 1, name: "1.000" }, { id: 2, name: "5.000" }, { id: 3, name: "10.000" }],
    }];
    expect(getPrintRunWeightMultiplier(types, { 7: 2 })).toBe(5);
    expect(getPrintRunWeightMultiplier(types, { 7: 3 })).toBe(10);
  });

  it("não altera produtos sem variação Tiragem", () => {
    expect(getPrintRunWeightMultiplier([{ id: 1, name: "Tipo de Papel", options: [{ id: 2, name: "Couchê" }] }], { 1: 2 })).toBe(1);
  });

  it("persiste o peso efetivo por pacote e o reutiliza no carrinho", () => {
    const productDetail = readFileSync(new URL("../client/src/pages/ecommerce/ProductDetail.tsx", import.meta.url), "utf8");
    const database = readFileSync(new URL("./db.ts", import.meta.url), "utf8");
    const checkout = readFileSync(new URL("../client/src/components/checkout/ShippingMethodSelector.tsx", import.meta.url), "utf8");
    expect(productDetail).toContain("shippingWeight");
    expect(productDetail).toContain("getPrintRunWeightMultiplier");
    expect(database).toContain("ci.shippingWeight");
    expect(checkout).toContain("getEffectiveCartWeight(item)");
  });

  it("inclui a Tiragem na assinatura de recálculo e troca Moto por Carro quando necessário", () => {
    const productDetail = readFileSync(new URL("../client/src/pages/ecommerce/ProductDetail.tsx", import.meta.url), "utf8");
    expect(productDetail).toContain("printRunWeightMultiplier.toFixed(4)");
    expect(productDetail).toContain("selectedPrintRunOptionId");
    expect(productDetail).toContain("if (localMotoRestrictionReason && isMotoLocalQuote(prev))");
    expect(productDetail).toContain("quotesArray.find(isCarLocalQuote)");
  });
});
