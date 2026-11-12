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
    expect(form).toContain("enforceMaximumDimension(e.target.value, itemPricing?.maxWidth)");
    expect(form).not.toContain("itemPricing?.minWidth, itemPricing?.maxWidth");
    expect(form).not.toContain("itemPricing?.minHeight, itemPricing?.maxHeight");
    expect(pricing).toContain("minWidth: products.minWidth");
    expect(pricing).toContain("maxHeight: products.maxHeight");
  });

  it("preserva valores menores que 1 m² e não cria trava de mínimo no campo de altura", () => {
    expect(form).toContain("const billedArea = area > 0 ? Math.max(area, 1) : 0");
    expect(form).toContain("function enforceMaximumDimension");
    expect(form).not.toContain("Math.max(min && min > 0 ? min : 0, parsed)");
    expect(form).not.toContain("onBlur={(e) => {\n                                  updateSpec(\"height\"");
  });

  it("mantém o cálculo por área somente para m² e o cálculo unitário para pacote/unidade", () => {
    expect(form).toContain('pricing.calculationType === "m2" || pricing.calculationType === "metro_linear"');
    expect(form).toContain("return { unitPrice, totalPrice: unitPrice * item.quantity };");
  });
});
