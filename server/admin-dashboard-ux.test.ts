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

  it("mantém os cinco cards do Dashboard de Vendas em uma fileira ampla com rotas corretas", () => {
    ["Pedidos Hoje", "Com Problemas", "Em Produção", "Prontos p/ Envio", "Faturamento Hoje"].forEach((label) => {
      expect(source).toContain(`title="${label}"`);
    });
    expect(source).toContain('href="/admin/pedidos/novos"');
    expect(source).toContain('href="/admin/pre-impressao?status=aguardando_reenvio"');
    expect(source).toContain('href="/admin/producao/kanban"');
    expect(source).toContain('href="/admin/logistica/expedicao"');
    expect(source).toContain('href="/admin/financeiro/fluxo"');
    expect(source).toContain("getSalesDashboardSummary.useQuery");
    expect(source).toContain("lg:grid-cols-5");
  });

  it("nomeia as ações de detalhe e usa a marca correta no rodapé", () => {
    expect(source).toContain('aria-label={`Ver detalhes do pedido ${order.orderNumber}`}');
    expect(source).toContain("Maria Imprime. Todos os direitos reservados.");
    expect(source).not.toContain("Sistema Online");
  });
});
