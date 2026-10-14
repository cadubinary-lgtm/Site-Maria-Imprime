import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const detail = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");

describe("botão Produzir na Pré-Impressão", () => {
  it("fica na linha de rodapé ao lado do checkbox de aprovação", () => {
    const actionRowStart = detail.indexOf('className="flex items-center justify-between gap-3 border-t border-gray-100 pt-2"');
    const previewStart = detail.indexOf("{selectedPreviewUrl &&", actionRowStart);
    const actionRow = detail.slice(actionRowStart, previewStart);

    expect(actionRowStart).toBeGreaterThan(-1);
    expect(actionRow).toContain("Arte Final Aprovada");
    expect(actionRow).toContain("▶ Produzir");
    expect(actionRow).toContain("setShowProductionConfirm(true)");
    expect(actionRow).toContain("bg-pink-600 hover:bg-pink-700");
    expect(actionRow).not.toContain("w-full");
    expect(detail).not.toContain("Bloco fixo: Arte Final Aprovada + Produzir");
  });
});
