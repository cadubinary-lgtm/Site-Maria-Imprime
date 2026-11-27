import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const productDetailPath = resolve(process.cwd(), "client/src/pages/ecommerce/ProductDetail.tsx");

describe("autoavanço do configurador de produto", () => {
  it("resolve a primeira etapa pendente em ordem após medidas, arquivo, link e prazo", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain("const requestAdvanceToNextPendingStep = () => setAdvanceRequest");
    expect(source).toContain("if (advanceRequest === 0) return;");
    expect(source).toContain("if (requiresArtwork && !artComplete) pendingSteps.push({ index: artworkStepIdx, id: \"file-upload\" });");
    expect(source).toContain("if (!selectedDeliveryOption) pendingSteps.push({ index: prazoStepIdx, id: \"prazo\" });");
    expect(source).toContain("if (!selectedShipping && !hasActiveCartShipping) pendingSteps.push({ index: deliveryStepIdx, id: \"delivery-options\" });");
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

    expect(source).toContain("const measuresInteractedRef = useRef(false);");
    expect(source).toContain("const measuresTimerRef = useRef<{");
    expect(source).toContain("const dimensionsAreValid = Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0;");
    expect(source).toContain("if (!measuresInteractedRef.current || !dimensionsAreValid) return;");
    expect(source).toContain('onChange={e => handleDimensionChange("width", e.target.value)}');
    expect(source).toContain('onChange={e => handleDimensionChange("height", e.target.value)}');
    expect(source).toContain("const handleDimensionChange = (field: \"width\" | \"height\", value: string)");
    expect(source).toContain("}, DIMENSIONS_AUTO_ADVANCE_MS);");
    expect(source).toContain("Medidas confirmadas — avançando em {measuresCountdown}s...");
    expect(source).not.toContain("useEffect(() => {\n    const w = dimWidth.trim();");
  });

  it("redefine a confirmação ao reabrir Medidas e só confirma por timer ou botão", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain("const [dimensionsConfirmed, setDimensionsConfirmed] = useState(false);");
    expect(source).toContain("if (isDimensionsStep && !openSteps[idx])");
    expect(source).toContain("setDimensionsConfirmed(false);");
    expect(source).toContain("measuresInteractedRef.current = false;");
    expect(source).toContain("if (isM2 && !dimensionsConfirmed) pendingSteps.push({ index: dimStepIdx, id: \"dimensions\" });");
    expect(source).toContain("setDimensionsConfirmed(true);");
  });

  it("abre e posiciona o Resumo do pedido quando os termos são o último pendente", () => {
    const source = readFileSync(productDetailPath, "utf8");

    expect(source).toContain("const scrollToOrderSummary = () =>");
    expect(source).toContain("const noPendingConfiguration = missingFields.every((field) => field.id === \"terms\");");
    expect(source).toContain("setIsOrderSummaryOpen(true);");
    expect(source).toContain("scrollToOrderSummary();");
    expect(source).toContain('id="product-order-summary"');
    expect(source).toContain("scroll-mt-24");
  });
});
