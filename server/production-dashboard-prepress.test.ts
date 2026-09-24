import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const source = fs.readFileSync(path.resolve(process.cwd(), "client/src/pages/erp/ProductionDashboard.tsx"), "utf8");

describe("indicadores de Pré-Impressão no Dashboard de Produção", () => {
  it("reutiliza a procedure oficial de indicadores e exibe os dois status", () => {
    expect(source).toContain("trpc.admin.getPrepressMenuIndicators.useQuery()");
    expect(source).toContain("Liberado para análise");
    expect(source).toContain("Arte Final Aprovada");
    expect(source).toContain('aria-label="Resumo operacional"');
    expect(source).toContain("md:grid-cols-4 xl:grid-cols-7");
    expect(source).not.toContain('aria-label="Status de Pré-Impressão"');
  });
});
