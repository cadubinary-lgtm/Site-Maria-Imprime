import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const detail = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const queue = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminPreImpressao.tsx"), "utf8");

describe("nomenclatura e ações de Pré-Impressão", () => {
  it("usa os novos rótulos no dropdown e nas tags externas", () => {
    expect(detail).toContain('value: "liberado_analise",              label: "Analisar"');
    expect(detail).toContain('value: "arte_final_aprovada",           label: "Arte Final Aprovada pelo cliente"');
    expect(queue).toContain('liberado_analise: "Analisar"');
    expect(queue).toContain('arte_final_aprovada: "Arte Final Aprovada pelo cliente"');
  });

  it("mantém Enviar para o Cliente ao lado de Salvar modelo em uma linha compacta", () => {
    const rowStart = detail.indexOf('<div className="flex flex-wrap items-center gap-2">');
    const rowEnd = detail.indexOf('</div>', rowStart);
    const actionRow = detail.slice(rowStart, rowEnd);
    expect(actionRow).toContain("Salvar modelo");
    expect(actionRow).toContain("Enviar para o Cliente");
    expect(actionRow).toContain("flex-1 min-w-0 px-2 text-[10px]");
  });
});
