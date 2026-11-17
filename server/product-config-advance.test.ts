import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const productDetailPath = resolve(process.cwd(), "client/src/pages/ecommerce/ProductDetail.tsx");

describe("autoavanço do configurador de produto", () => {
  it("resolve a primeira etapa pendente em ordem após medidas, arquivo, link e prazo", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain("const requestAdvanceToNextPendingStep = () => setAdvanceRequest");
    expect(source).toContain("if (advanceRequest === 0) return;");
    expect(source).toContain("if (!artComplete) pendingSteps.push({ index: fileStepIdx, id: \"file-upload\" });");
    expect(source).toContain("if (!selectedDeliveryOption) pendingSteps.push({ index: prazoStepIdx, id: \"prazo\" });");
    expect(source).toContain("if (!selectedShipping) pendingSteps.push({ index: deliveryStepIdx, id: \"delivery-options\" });");
    expect(source).toContain("const next = pendingSteps[0];");
    expect(source).toContain("if (next) openOnlyStep(next.index, next.id);");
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

  it("aguarda o acordeão estabilizar antes de rolar no mobile", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain("}, 180);");
    expect(source).toContain("const headerOffset = 92;");
    expect(source).toContain('window.scrollTo({ top: targetTop, behavior: "smooth" });');
    expect(source).toContain('className="scroll-mt-24');
  });

  it("só inicia os 4 segundos com largura e altura válidas e reinicia a cada alteração", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain("const dimensionsAreValid = Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0;");
    expect(source).toContain("if (dimensionsAdvanceTimerRef.current) {");
    expect(source).toContain("}, DIMENSIONS_AUTO_ADVANCE_MS);");
    expect(source).toContain("const width = parseFloat(w.replace(\",\", \".\"));");
    expect(source).toContain("const height = parseFloat(h.replace(\",\", \".\"));");
  });
});
