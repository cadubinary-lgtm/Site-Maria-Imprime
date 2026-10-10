import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const source = fs.readFileSync(path.resolve(process.cwd(), "client/src/pages/erp/ProductionDashboard.tsx"), "utf8");

describe("indicadores de Pré-Impressão no Dashboard de Produção", () => {
  it("reutiliza a procedure oficial de indicadores e exibe os dois status", () => {
    expect(source).toContain("trpc.admin.getPrepressMenuIndicators.useQuery()");
    expect(source).toContain("getPrepressIndicators(orders as any[])");
    expect(source).toContain('aria-label="Indicadores da pré-impressão"');
    expect(source).toContain('label="Aguardando Liberação"');
    expect(source).toContain("Liberado para análise");
    expect(source).toContain("Nova Arte Recebida");
    expect(source).toContain("prepressIndicators?.novaArteRecebida ?? 0");
    expect(source).toContain("Arte Final Aprovada");
    expect(source).toContain('aria-label="Resumo operacional"');
    expect(source).toContain("md:grid-cols-4 xl:grid-cols-8");
    expect(source).not.toContain('aria-label="Status de Pré-Impressão"');
  });

  it("atualiza os cards com a mesma cadência de refetch da Pré-Impressão", () => {
    expect(source).toContain("staleTime: 5 * 1000");
    expect(source).toContain("refetchInterval: 10 * 1000");
    expect(source).toContain("refetchOnWindowFocus: true");
    expect(source).toContain('label="Liberado para Análise"');
    expect(source).toContain('label="Arte aprovada"');
  });

  it("filtra a fila por card sem alterar a árvore de rotas e combina com vendedor", () => {
    expect(source).toContain("const [quickCardFilter, setQuickCardFilter]");
    expect(source).toContain("const toggleQuickCardFilter = (filter: string) =>");
    expect(source).toContain('aria-label="Filtrar por Vendedor"');
    expect(source).toContain('aria-pressed={quickCardFilter === stage.key}');
    expect(source).toContain('quickCardFilter === "liberado_analise"');
    expect(source).toContain('sellerFilter === "__site__"');
    expect(source).toContain('href: "/admin/status-producao?status=impresso"');
  });

  it("exibe o resumo de Status de Produção abaixo da fila principal", () => {
    expect(source).toContain("PRODUCTION_STATUS_STAGES");
    expect(source).toContain('aria-label="Status de Produção"');
    expect(source).toContain("productionStatusSummary");
    expect(source).toContain("Pendente");
    expect(source).toContain("Impresso");
    expect(source).toContain("Acabamento Finalizado");
  });
});
