import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminDashboard.tsx"), "utf8");

describe("dashboard administrativo", () => {
  it("padroniza atalhos e indicadores na identidade rosa sem alterar alertas semânticos", () => {
    expect(source).toContain("text-pink-600");
    expect(source).toContain("bg-pink-100");
    expect(source).toContain("bg-amber-100");
    expect(source).not.toContain("text-orange-500");
  });

  it("expõe indicadores, gráficos e tabela com semântica acessível", () => {
    expect(source).toContain('aria-label="Indicadores principais"');
    expect(source).toContain('aria-label="Gráfico de faturamento dos últimos sete dias"');
    expect(source).toContain('aria-label="Gráfico de distribuição de pedidos por status"');
    expect(source).toContain('scope="col"');
  });

  it("mantém os cinco cards do Dashboard de Vendas em uma fileira ampla e filtrável", () => {
    ["Pedidos Hoje", "Com Problemas", "Em Produção", "Prontos p/ Envio", "Faturamento Hoje"].forEach((label) => {
      expect(source).toContain(`title="${label}"`);
    });
    expect(source).toContain("getSalesDashboardSummary.useQuery");
    expect(source).toContain("lg:grid-cols-5");
    expect(source).toContain('const [selectedOrderFilter, setSelectedOrderFilter]');
    expect(source).toContain("const filteredDashboardOrders = useMemo");
    expect(source).toContain("const toggleDashboardFilter");
    expect(source).toContain('aria-label={`Filtrar tabela de pedidos por ${title}`}');
    expect(source).toContain("cursor-pointer");
    expect(source).toContain('selectedOrderFilter === "problems"');
    expect(source).toContain('selectedOrderFilter === "production"');
    expect(source).toContain('selectedOrderFilter === "ready"');
    expect(source).toContain('selectedOrderFilter === "revenue"');
  });

  it("exibe indicadores estratégicos com valor no topo e filtros operacionais", () => {
    ["Ticket Médio", "Conversão de Orçamentos", "Novos Clientes", "Clientes Recorrentes", "Pedidos Atrasados", "Prazo Crítico"].forEach((label) => {
      expect(source).toContain(`title="${label}"`);
    });
    expect(source).toContain('aria-label="Indicadores estratégicos de vendas"');
    expect(source).toContain("averageTicket");
    expect(source).toContain("quotationConversionRate");
    expect(source).toContain('selectedOrderFilter === "overdue"');
    expect(source).toContain('selectedOrderFilter === "due_soon"');
  });

  it("resume as subpastas comerciais com acesso direto aos fluxos", () => {
    ["Novos Pedidos", "Orçamentos em aberto", "Comissões a pagar", "Carrinhos abandonados"].forEach((label) => {
      expect(source).toContain(`title="${label}"`);
    });
    expect(source).toContain('href="/admin/pedidos/novos"');
    expect(source).toContain('href="/admin/orcamentos"');
    expect(source).toContain('href="/admin/comissoes"');
    expect(source).toContain('href="/admin/pedidos?view=carrinho-abandonado"');
    expect(source).toContain("function ModuleKpiCard");
  });

  it("mantém cards indicadores neutros e ícones padronizados em rosa", () => {
    expect(source).toContain("border-gray-100 bg-white");
    expect(source).toContain("bg-neutral-50 [&_svg]:text-pink-600");
    expect(source).toContain("border-gray-300 bg-white ring-1 ring-gray-200");
    expect(source).not.toContain('active ? "border-pink-300 bg-pink-50');
  });

  it("posiciona o valor acima do título nos cards e nos status do Kanban", () => {
    const kpiStart = source.indexOf("function KpiCard");
    const kpiBlock = source.slice(kpiStart, source.indexOf("function AlertItem", kpiStart));
    expect(kpiBlock.indexOf("{value}</p>")).toBeLessThan(kpiBlock.indexOf("{title}</p>"));
    expect(kpiBlock.indexOf("Filtrar pedidos →")).toBeGreaterThan(kpiBlock.indexOf("{title}</p>"));

    const kanbanStart = source.indexOf("kanbanCols.map");
    const kanbanBlock = source.slice(kanbanStart, source.indexOf("</div>", kanbanStart));
    expect(kanbanBlock.indexOf("{count}")).toBeLessThan(kanbanBlock.indexOf("{col.label}"));
  });

  it("prioriza pedidos filtrados e agrupa os gráficos na parte inferior", () => {
    const donutIndex = source.indexOf("Pedidos por Status");
    const ordersIndex = source.indexOf("{selectedFilterLabel}");
    const revenueIndex = source.indexOf("Faturamento (últimos 7 dias)");

    expect(donutIndex).toBeGreaterThan(-1);
    expect(ordersIndex).toBeGreaterThan(-1);
    expect(revenueIndex).toBeGreaterThan(ordersIndex);
    expect(donutIndex).toBeGreaterThan(revenueIndex);
  });

  it("mantém os campos do Kanban neutros e destaca somente o selecionado", () => {
    expect(source).toContain("border-t-4 border-t-transparent bg-gray-100");
    expect(source).toContain('selectedOrderFilter === `kanban_${col.key}` ? "border-t-pink-600"');
    expect(source).not.toContain('color: "bg-orange-100 text-orange-700"');
    expect(source).not.toContain('color: "bg-red-100 text-red-700"');
  });

  it("nomeia as ações de detalhe e usa a marca correta no rodapé", () => {
    expect(source).toContain('aria-label={`Ver detalhes do pedido ${order.orderNumber}`}');
    expect(source).toContain("Maria Imprime. Todos os direitos reservados.");
    expect(source).not.toContain("Sistema Online");
  });
});
