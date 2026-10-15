import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/FinanceiroPagamentosRetirada.tsx"), "utf8");
const routerSource = readFileSync(resolve(import.meta.dirname, "./routers-financeiro.ts"), "utf8");

describe("central de pagamentos na retirada", () => {
  it("usa retângulos neutros e rosa somente no filtro selecionado", () => {
    expect(source).toContain("rounded-md border text-xs font-medium transition-colors");
    expect(source).toContain("border-gray-200 bg-gray-100 text-gray-600 hover:bg-gray-200");
    expect(source).toContain("border-pink-600 bg-pink-600 text-white hover:bg-pink-700");
    expect(source).toContain("text-pink-600");
  });

  it("oferece Todos e memoriza o filtro da própria tela", () => {
    expect(source).toContain('const PICKUP_FILTER_STORAGE_KEY = "admin-financeiro-pagamentos-retirada-filter"');
    expect(source).toContain("window.localStorage.setItem(PICKUP_FILTER_STORAGE_KEY, filterStatus)");
    expect(source).toContain(">\n          Todos\n        </Button>");
    expect(source).toContain('onClick={() => { setFilterStatus(""); setPage(1); }}');
  });

  it("substitui as colunas antigas por uma coluna Entregue neutra", () => {
    expect(source).toContain('entregue: { label: "Entregue", color: "bg-gray-100 text-gray-700"');
    expect(source).not.toContain('label: "Retirado (Cliente)"');
    expect(source).not.toContain('label: "Retirado (Terceiros)"');
    expect(source).toContain('border-gray-200 bg-gray-100 p-2 text-gray-700');
  });

  it("identifica filtros e ações de alteração de status por pedido", () => {
    expect(source).toContain("aria-pressed={filterStatus === k}");
    expect(source).toContain('aria-label={`Alterar pedido ${item.orderNumber} para ${actionLabel(ns)}`}');
    expect(source).toContain('status: "entregue"');
    expect(source).toContain("aria-busy={atualizarStatus.isPending}");
  });

  it("mantém pedidos Entregues na consulta da fila", () => {
    expect(routerSource).toContain('eq(orders.status, "entregue")');
    expect(routerSource).toContain('entregue: "entregue"');
    expect(routerSource).toContain('status: z.enum(["aguardando_producao", "pronto_retirada", "pago", "entregue"');
    expect(routerSource).toContain("deliveryProtocol: order.deliveryProtocol");
  });

  it("permite abrir o protocolo pelo card Entregue e mostra o contador da coluna", () => {
    expect(source).toContain('Ver Protocolo de Entrega');
    expect(source).toContain('setProtocolOrder(item)');
    expect(source).toContain('items.length}</Badge>');
    expect(source).toContain('Retirado por:');
    expect(source).toContain('Entregue por:');
    expect(source).toContain('protocolOrder.deliveryProtocol.deliveredBy');
    expect(source).toContain('toLocaleString("pt-BR")');
  });
});
