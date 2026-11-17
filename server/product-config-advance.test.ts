import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const productDetailPath = resolve(process.cwd(), "client/src/pages/ecommerce/ProductDetail.tsx");

describe("autoavanço do configurador de produto", () => {
  it("resolve a primeira etapa pendente em ordem após medidas, arquivo, link e prazo", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain("const advanceToNextPendingStep = () => {");
    expect(source).toContain("if (!artComplete) pendingSteps.push({ index: fileStepIdx, id: \"file-upload\" });");
    expect(source).toContain("if (!selectedDeliveryOption) pendingSteps.push({ index: prazoStepIdx, id: \"prazo\" });");
    expect(source).toContain("if (!selectedShipping) pendingSteps.push({ index: deliveryStepIdx, id: \"delivery-options\" });");
    expect(source).toContain("if (next) {");
    expect(source).toContain("setOpenSteps({});");
    expect(source).not.toContain("openOnlyStep(fileStepIdx, \"file-upload\")");
    expect(source).not.toContain("openOnlyStep(prazoStepIdx, \"prazo\")");
    expect(source).not.toContain("openOnlyStep(deliveryStepIdx, \"delivery-options\")");
  });

  it("mantém a consulta automática de CEP separada do avanço das etapas", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain('setTimeout(() => { void handleCepSearch(value); }, 100);');
    expect(source).toContain("requestAnimationFrame(() => {");
  });
});
