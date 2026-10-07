import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/components/products/ProductVariationManager.tsx"), "utf8");

describe("gestão de variações de produto", () => {
  it("associa busca e escolhas de segmento e produto aos seus estados", () => {
    expect(source).toContain('htmlFor="variation-product-search"');
    expect(source).toContain('id="variation-product-search"');
    expect(source).toContain('aria-pressed={selectedSegmentId === null}');
    expect(source).toContain('aria-pressed={selectedProductId === product.id}');
  });

  it("oferece checkboxes acessíveis para cada opção global", () => {
    expect(source).toContain('aria-controls={`global-variation-options-${variationType.id}`}');
    expect(source).toContain('id={`global-variation-options-${variationType.id}`}');
    expect(source).toContain('<Checkbox');
    expect(source).toContain('aria-label={`Vincular ${option.name} a ${selectedProduct.name}`}');
  });

  it("indica seleção e salvamento sem alterar a configuração de outro produto", () => {
    expect(source).toContain('Salvar opções de {selectedProduct.name}');
    expect(source).toContain('utils.adminVariations.getProductOptionLinks.invalidate({ productId: selectedProductId })');
    expect(source).toContain('utils.variations.getByProduct.invalidate({ productId: selectedProductId })');
  });
});
