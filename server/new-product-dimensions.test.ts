import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminNewProduct.tsx"), "utf8");

describe("dimensões do Novo Produto por tipo de cobrança", () => {
  it("mantém quatro dimensões para Unidade e m², limita Metro Linear e remove Pacote", () => {
    expect(source).toContain('createForm.calculationType !== "pacote"');
    expect(source).toContain('createForm.calculationType !== "metro_linear"');
    expect(source).toContain('id="create-minWidth"');
    expect(source).toContain('id="create-minHeight"');
    expect(source).toContain('id="create-maxWidth"');
    expect(source).toContain('id="create-maxHeight"');
  });

  it("preserva o tipo de cobrança e os valores dimensionais no estado existente", () => {
    expect(source).toContain("value={createForm.calculationType}");
    expect(source).toContain("calculationType: value,");
    expect(source).toContain('price: ""');
    expect(source).toContain('pixPricePerM2: ""');
    expect(source).toContain('minWidth: ""');
    expect(source).toContain('priceTiers: [],');
    expect(source).toContain("value={createForm.minWidth}");
    expect(source).toContain("value={createForm.minHeight}");
    expect(source).toContain("value={createForm.maxWidth}");
    expect(source).toContain("value={createForm.maxHeight}");
  });

  it("inicia preços, acréscimos e dimensões sem defaults numéricos", () => {
    expect(source).toContain('price: "",');
    expect(source).toContain('pixPrice: "",');
    expect(source).toContain('resellerPrice: "",');
    expect(source).toContain('pricePerM2: "",');
    expect(source).toContain('resellerPricePerM2: "",');
    expect(source).not.toContain('placeholder="0.10"');
    expect(source).not.toContain('placeholder="5.00"');
    expect(source).not.toContain('placeholder="0,00"');
  });
});
