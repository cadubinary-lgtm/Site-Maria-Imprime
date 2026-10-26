import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const editProductSource = readFileSync(
  resolve(import.meta.dirname, "../client/src/pages/admin/AdminProducts.tsx"),
  "utf8",
);
const newProductSource = readFileSync(
  resolve(import.meta.dirname, "../client/src/pages/admin/AdminNewProduct.tsx"),
  "utf8",
);
const logisticsSource = readFileSync(
  resolve(import.meta.dirname, "../client/src/components/products/ProductLogisticsTab.tsx"),
  "utf8",
);
const deliveryOptionsSource = readFileSync(
  resolve(import.meta.dirname, "../client/src/components/products/DeliveryOptionsManager.tsx"),
  "utf8",
);
const imageUploaderSource = readFileSync(
  resolve(import.meta.dirname, "../client/src/components/products/ProductImageUploader.tsx"),
  "utf8",
);
const segmentSelectorSource = readFileSync(
  resolve(import.meta.dirname, "../client/src/components/MultiSegmentSelector.tsx"),
  "utf8",
);

describe("Editar Produto — moeda brasileira e avanço automático", () => {
  it("mantém todos os preços em R$ 0,00 quando não há valor cadastrado", () => {
    expect(editProductSource).toContain('const DEFAULT_BRL_PRICE = "0,00";');
    expect(editProductSource).toContain("function toBrazilianEditPrice(value: unknown): string");
    expect(editProductSource).toContain("return formatted || DEFAULT_BRL_PRICE;");
    expect(editProductSource).toContain("resellerPrice: toBrazilianEditPrice(product.resellerPrice)");
    expect(editProductSource).toContain("resellerPricePerM2: toBrazilianEditPrice(product.resellerPricePerM2)");
  });

  it("confirma após 1000 ms todos os campos de digitação do formulário e do preço rápido", () => {
    expect(editProductSource.match(/scheduleProductPriceAutoAdvance/g)?.length).toBeGreaterThanOrEqual(15);
    for (const id of [
      "edit-name",
      "edit-description",
      "edit-pixPrice",
      "edit-resellerPrice",
      "edit-pixPricePerM2",
      "edit-resellerPricePerM2",
      "edit-minWidth",
      "edit-maxWidth",
      "edit-minHeight",
      "edit-maxHeight",
      "edit-card-description-line-1",
      "edit-card-description-line-2",
    ]) {
      expect(editProductSource).toContain(`id="${id}"`);
    }
  });

  it("inclui Peso e Dimensões da logística no mesmo avanço de 1000 ms", () => {
    expect(logisticsSource).toContain("scheduleProductPriceAutoAdvance");
    expect(logisticsSource.match(/scheduleProductPriceAutoAdvance\(e\.currentTarget\)/g)?.length).toBe(4);
  });

  it("exibe dimensões em metros na edição e converte para centímetros no payload", () => {
    expect(logisticsSource).toContain("const toMetersInput = (value: unknown)");
    expect(logisticsSource).toContain("return centimeters > 0 ? (centimeters / 100).toFixed(2) : ''");
    expect(logisticsSource).toContain("Largura (m)");
    expect(logisticsSource).toContain("Altura (m)");
    expect(logisticsSource).toContain("Comprimento (m)");
    expect(logisticsSource).toContain("parseFloat(width) * 100");
    expect(logisticsSource).toContain("parseFloat(height) * 100");
    expect(logisticsSource).toContain("parseFloat(length) * 100");
    expect(logisticsSource).not.toContain("Salvar Informações Logísticas");
  });

  it("mantém a persistência da edição por autosave após remover o botão", () => {
    expect(logisticsSource).toContain("hydratedProductIdRef.current = productId");
    expect(logisticsSource).toContain("hasUserEditedRef.current = true");
    expect(logisticsSource).toContain("shouldAutoSaveProductLogistics");
    expect(logisticsSource).toContain("saveTimerRef.current = window.setTimeout");
    expect(logisticsSource).toContain("void handleSave()");
    expect(logisticsSource).toContain("[weight, width, height, length, selectedCarriers, productId, isSaving]");
  });

  it("oculta a lista de transportadoras sem alterar o vínculo salvo", () => {
    expect(logisticsSource).not.toContain("Transportadoras Permitidas");
    expect(logisticsSource).toContain("selectedCarriers: (product as any).allowedCarrierIds || []");
    expect(logisticsSource).toContain("allowedCarrierIds: selectedCarriers");
  });

  it("oculta também o bloco visual de transportadoras no Novo Produto sem remover o payload", () => {
    expect(newProductSource).not.toContain("Transportadoras Permitidas");
    expect(newProductSource).toContain("allowedCarrierIds: [] as number[]");
    expect(newProductSource).toContain("allowedCarrierIds: createLogistics.allowedCarrierIds");
    expect(newProductSource).toContain("sourceAllowedCarrierIds");
  });

  it("exibe dimensões em metros no Novo Produto e mantém o payload interno em centímetros", () => {
    expect(newProductSource).toContain("toMetersInputValue");
    expect(newProductSource).toContain("width: toMetersInputValue(source.width)");
    expect(newProductSource).toContain("height: toMetersInputValue(source.height)");
    expect(newProductSource).toContain("length: toMetersInputValue(source.length)");
    expect(newProductSource).toContain("parseFloat(createLogistics.width) * 100");
    expect(newProductSource).toContain("parseFloat(createLogistics.height) * 100");
    expect(newProductSource).toContain("parseFloat(createLogistics.length) * 100");
    expect(newProductSource).toContain("Largura (m)");
    expect(newProductSource).toContain("Altura (m)");
    expect(newProductSource).toContain("Comprimento (m)");
  });

  it("cobre também o gerenciador de prazos e confirma que os demais componentes não têm campos de digitação", () => {
    expect(deliveryOptionsSource.match(/scheduleProductPriceAutoAdvance\(e\.currentTarget\)/g)?.length).toBeGreaterThanOrEqual(3);
    expect(imageUploaderSource).not.toMatch(/type="(?:text|number)"/);
    expect(segmentSelectorSource).not.toMatch(/<(?:Input|Textarea|input|textarea)\b/);
  });

  it("permite selecionar os prazos por produto e persiste o estado ativo do vínculo", () => {
    expect(deliveryOptionsSource).toContain("checked={option.isActive}");
    expect(deliveryOptionsSource).toContain("Usar prazo ${option.name} neste produto");
    expect(deliveryOptionsSource).toContain("setOptions((prev) => prev.map");
    expect(deliveryOptionsSource).toContain("toggleActiveMutation.mutateAsync({ id: option.id, isActive: nextIsActive })");
    expect(deliveryOptionsSource).toContain("setOptions((prev) => prev.map((item) => (");
  });

  it("preserva o salvamento automático do formulário Editar Produto", () => {
    expect(editProductSource).toContain("await handleSave(true);");
    expect(editProductSource).toContain('setEditAutoSaveState("saved");');
    expect(editProductSource).toContain('"Salvo automaticamente"');
  });
});
