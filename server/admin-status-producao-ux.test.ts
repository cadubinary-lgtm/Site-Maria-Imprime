import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminStatusProducao.tsx"), "utf8");

describe("painel administrativo de status de produção", () => {
  it("padroniza carregamento e filtros na identidade rosa", () => {
    expect(source).toContain("text-pink-600");
    expect(source).toContain("bg-pink-600 text-white");
    expect(source).not.toContain("bg-orange-500 text-white");
  });

  it("expõe busca, filtros e contagem com estados acessíveis", () => {
    expect(source).toContain('placeholder="Número do pedido"');
    expect(source).toContain('aria-label="Data inicial"');
    expect(source).toContain('aria-label="Data final"');
    expect(source).toContain("encontrado");
  });

  it("identifica e protege a alteração de status por pedido", () => {
    expect(source).toContain('updateProductionMutation.isPending');
    expect(source).toContain('orderItemId: itemId');
    expect(source).toContain('href={`/admin/pedidos/${order.id}?view=production&from=dashboard-producao`}');
  });

  it("exibe o resumo dos três status na área operacional", () => {
    expect(source).toContain('aria-label="Status de Produção"');
    expect(source).toContain("const PRODUCTION_STATUS_STAGES = [");
    expect(source).toContain('description: "Aguardando início da impressão"');
    expect(source).toContain('description: "Aguardando acabamento"');
    expect(source).toContain('description: "Conferência final em andamento"');
    expect(source).toContain('aria-pressed={quickCardFilter === stage.key}');
  });

  it("mantém a fila pendente visível ao abrir Já impressos", () => {
    expect(source).toContain("const priorityOrders = filteredOrders.filter((order) => (");
    expect(source).not.toContain('const priorityOrders = labelPrintFilter === "printed" ? []');
    expect(source).toContain('aria-label="Controle de impressão de etiquetas"');
    expect(source).toContain("As filas pendente e já impressa permanecem disponíveis");
    expect(source).toContain('{labelPrintFilter === "printed" && printedLabelCount > 0 && (');
  });

  it("mantém os controles de cada item agrupados e alinhados à direita", () => {
    expect(source).toContain("flex flex-wrap items-center justify-end gap-2 rounded-lg border border-gray-200 bg-gray-50");
    expect(source).toContain("<div className=\"mt-3 flex justify-end\">");
    expect(source).toContain("sm:w-auto sm:text-sm");
  });
});
