import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const source = fs.readFileSync(path.resolve(process.cwd(), "client/src/pages/erp/ProductionDashboard.tsx"), "utf8");

describe("indicadores de Pré-Impressão no Dashboard de Produção", () => {
  it("reutiliza a procedure oficial de indicadores e exibe os dois status", () => {
    expect(source).toContain("trpc.admin.getPrepressMenuIndicators.useQuery(undefined, {");
    expect(source).toContain('aria-label="Pré-Impressão"');
    expect(source).toContain('label="Aguardando Liberação"');
    expect(source).toContain('prepressIndicators?.aguardandoLiberacaoComercial ?? 0');
    expect(source).toContain('label="Liberado para Análise"');
    expect(source).toContain('label="Arte aprovada"');
    expect(source).toContain("Liberado para análise");
    expect(source).toContain("Nova Arte Recebida");
    expect(source).toContain("prepressIndicators?.novaArteRecebida ?? 0");
    expect(source).toContain("Arte Final Aprovada");
    expect(source).toContain('aria-label="Resumo operacional"');
    expect(source).toContain("md:grid-cols-4 xl:grid-cols-8");
    expect(source).not.toContain('aria-label="Status de Pré-Impressão"');
  });

  it("torna todos os cards filtros rápidos e atualiza os indicadores automaticamente", () => {
    expect(source).toContain("const [quickCardFilter, setQuickCardFilter]");
    expect(source).toContain("const toggleQuickCardFilter = (filter: string) =>");
    expect(source).toContain('aria-pressed={quickCardFilter === filter || (filter === "total" && !quickCardFilter)}');
    expect(source).toContain('aria-pressed={quickCardFilter === stage.key}');
    expect(source).toContain("refetchInterval: 10 * 1000");
    expect(source).toContain("refetchOnWindowFocus: true");
    expect(source).toContain('quickCardFilter === "awaiting_release"');
    expect(source).toContain('quickCardFilter === "approved"');
  });

  it("mantém o conteúdo do Dashboard expandido sem max-width na raiz", () => {
    expect(source).toContain('<div className="w-full space-y-5">');
    expect(source).not.toContain("max-w-7xl");
  });

  it("mantém Status de Produção neutro por padrão e rosa apenas quando ativo", () => {
    expect(source).toContain("border-gray-200 bg-gray-100 p-3 text-left text-gray-700");
    expect(source).toContain("border-2 border-pink-600 bg-pink-600 text-white");
    expect(source).toContain("quickCardFilter === stage.key ?");
  });

  it("usa o mesmo contêiner visual e posiciona os cards à direita de Pré-Impressão", () => {
    expect(source).toContain('aria-label="Pré-Impressão"');
    expect(source).toContain("Acompanhe as artes em análise, aprovadas e os pedidos já encaminhados para produção.");
    expect(source).toContain("lg:grid-cols-[minmax(220px,0.8fr)_minmax(0,2fr)]");
    expect(source).toContain("sm:grid-cols-3");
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
