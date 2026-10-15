import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/FinanceiroPagamentosRetirada.tsx"), "utf8");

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

  it("mantém os status de pagamento e retirada com suas cores semânticas", () => {
    expect(source).toContain('pago: { label: "A Receber", color: "bg-green-100 text-green-700"');
    expect(source).toContain('retirado_cliente: { label: "Retirado (Cliente)", color: "bg-emerald-100 text-emerald-700"');
    expect(source).toContain('border-gray-200 bg-gray-100 p-2 text-gray-700');
  });

  it("identifica filtros e ações de alteração de status por pedido", () => {
    expect(source).toContain("aria-pressed={filterStatus === k}");
    expect(source).toContain('aria-label={`Alterar pedido ${item.orderNumber} para ${STATUS_CONFIG[ns].label}`}');
    expect(source).toContain("aria-busy={atualizarStatus.isPending}");
  });
});
