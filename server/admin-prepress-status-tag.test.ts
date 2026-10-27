import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminPreImpressao.tsx"), "utf8");
const labelHelper = source.slice(
  source.indexOf("function getPrepressSpecificationLabel"),
  source.indexOf("const PRIORITY_PAGE_SIZE"),
);

describe("tag de status da fila de Pré-impressão", () => {
  it("filtra os status pós-produção antes de montar a segunda tag", () => {
    expect(source).toContain("PREPRESS_ITEM_STATUSES.has(status)");
    expect(source).toContain('order.status === "analisando" ? "analisando"');
    expect(source).not.toContain("const status = statuses[0] ?? order.preProductionStatus;");
  });

  it("exibe Analisando para a fase de conferência sem reutilizar acabamento_finalizado", () => {
    expect(source).toContain('analisando: "Analisando"');
    expect(source).toContain('status === "em_producao" ? "em_producao" : null');
    expect(labelHelper).not.toContain('status === "acabamento_finalizado"');
  });
});
