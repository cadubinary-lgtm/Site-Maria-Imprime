import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminOrders.tsx"), "utf8");

describe("listagem administrativa de pedidos", () => {
  it("padroniza a operação na identidade rosa e preserva aviso semântico", () => {
    expect(source).toContain('text-pink-600');
    expect(source).toContain('bg-pink-600 text-white hover:bg-pink-700');
    expect(source).toContain('bg-amber-50 text-amber-800');
    expect(source).not.toContain('bg-orange-100 text-orange-800');
  });

  it("expõe busca, filtros e resultados com estados acessíveis", () => {
    expect(source).toContain('htmlFor="admin-orders-search"');
    expect(source).toContain('aria-expanded={showFilters}');
    expect(source).toContain('aria-controls="admin-order-status-filters"');
    expect(source).toContain('aria-pressed={filter === opt.id}');
    expect(source).toContain('aria-live="polite"');
  });

  it("mantém no Desktop a busca e os status em pills compactas, sem remover o Mobile expansível", () => {
    expect(source).toContain('className="hidden md:block space-y-3"');
    expect(source).toContain("flex flex-wrap items-end gap-3");
    expect(source).toContain("flex flex-wrap gap-2");
    expect(source).toContain('className="h-9 pl-9"');
    expect(source).toContain("bg-slate-700 text-white hover:bg-slate-800");
    expect(source).toContain("border-gray-200 bg-white text-gray-700 hover:bg-gray-100");
    expect(source).toContain("basis-full border-t border-gray-200 pt-3");
    expect(source).toContain('<RotateCcw className="mr-2 h-4 w-4"');
    expect(source).toContain("Refazendo material");
    expect(source).toContain('aria-label="Pedidos refazendo material"');
    expect(source).toContain("const reworkOrders = useMemo");
    expect(source).toContain('aria-label={`Ver pedido em refação ${order.orderNumber}`}');
    expect(source).toContain('backgroundColor: "#334155"');
    expect(source).not.toContain("rounded-full px-3 py-1.5 text-xs");
    expect(source).toContain('className="md:hidden pt-2 space-y-4"');
    expect(source).toContain('aria-label="Filtrar por Vendedor"');
    expect(source).toContain('Todo período');
    expect(source).toContain('id="admin-orders-period-start"');
  });

  it("expõe o filtro administrativo por vendedor com venda direta", () => {
    expect(source).toContain('aria-label="Filtrar por Vendedor"');
    expect(source).toContain("Venda Direta (Site)");
    expect(source).toContain("trpc.checkout.getActiveSellers.useQuery");
    expect(source).toContain("sellerQueryInput");
  });

  it("separa visualmente período, status e refação no Desktop", () => {
    expect(source).toContain('className="flex flex-wrap items-center gap-3 border-t border-gray-200 pt-3" aria-label="Filtrar pedidos por status"');
    expect(source).toContain('className="basis-full border-t border-gray-200 pt-3"');
  });

  it("nomeia a tabela e as ações operacionais dos pedidos", () => {
    expect(source).toContain('scope="col"');
    expect(source).toContain('aria-label={`Ver detalhes do pedido ${order.orderNumber}`}');
    expect(source).toContain('aria-label={`Mover o pedido ${order.orderNumber} para a lixeira`}');
    expect(source).toContain('Último login: {order.customerLastLogin ? fmtDate(order.customerLastLogin) : "Não informado"}');
  });
});
