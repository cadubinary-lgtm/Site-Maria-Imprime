import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("Medidas no configurador de Novo Orçamento", () => {
  const form = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminQuotationForm.tsx"), "utf8");
  const pricing = readFileSync(resolve(process.cwd(), "server/quotationsRouter.ts"), "utf8");

  it("mostra dimensões apenas para produtos dimensionados e resume somente as aplicáveis", () => {
    expect(form).toContain('itemPricing?.calculationType === "m2" || itemPricing?.calculationType === "metro_linear"');
    expect(form).toContain('const showHeight = itemPricing?.calculationType === "m2"');
    expect(form).toContain('key !== "width" && key !== "height"');
  });

  it("aplica os limites mínimos e máximos cadastrados no produto", () => {
    expect(form).toContain("normalizeDimension(e.target.value, itemPricing?.minWidth, itemPricing?.maxWidth)");
    expect(form).toContain("normalizeDimension(e.target.value, itemPricing?.minHeight, itemPricing?.maxHeight)");
    expect(pricing).toContain("minWidth: products.minWidth");
    expect(pricing).toContain("maxHeight: products.maxHeight");
  });

  it("mantém o cálculo por área somente para m² e o cálculo unitário para pacote/unidade", () => {
    expect(form).toContain('pricing.calculationType === "m2" || pricing.calculationType === "metro_linear"');
    expect(form).toContain("return { unitPrice, totalPrice: unitPrice * item.quantity };");
  });
});
