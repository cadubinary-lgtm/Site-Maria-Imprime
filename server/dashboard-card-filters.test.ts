import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(resolve(import.meta.dirname, `../client/src/${file}`), "utf8");

const quotations = read("pages/admin/AdminQuotations.tsx");
const products = read("pages/admin/AdminProductsDashboard.tsx");
const abandoned = read("pages/admin/AdminAbandonedCarts.tsx");
const customers = read("pages/admin/ClientsManager.tsx");
const reports = read("pages/admin/AdminDashboard.tsx");

describe("filtros interativos dos cards das dashboards", () => {
  it("filtra Orçamentos por card e alterna a seleção", () => {
    expect(quotations).toContain("selectedCardFilter");
    expect(quotations).toContain("visibleRows");
    expect(quotations).toContain("cursor-pointer");
    expect(quotations).toContain("convertedOrderId");
    expect(quotations).toContain("writeDashboardFilter");
    expect(quotations).toContain("Mostrando ${visibleRows.length} de ${rows.length}");
  });

  it("filtra Produtos por imagem, pagamento e revisão", () => {
    expect(products).toContain("selectedCard");
    expect(products).toContain("filteredProducts");
    expect(products).toContain('selectedCard === "withoutImage"');
    expect(products).toContain("cursor-pointer");
    expect(products).toContain("writeDashboardFilter");
    expect(products).toContain("Limpar filtro");
  });

  it("filtra Carrinhos Abandonados por itens e valor", () => {
    expect(abandoned).toContain("selectedCard");
    expect(abandoned).toContain('selectedCard === "items"');
    expect(abandoned).toContain('selectedCard === "value"');
    expect(abandoned).toContain("cursor-pointer");
    expect(abandoned).toContain("writeDashboardFilter");
    expect(abandoned).toContain("Mostrando {filteredCarts.length} de {carts.length}");
  });

  it("filtra Clientes pelo ranking e pelos tipos", () => {
    expect(customers).toContain("dashboardCardFilter");
    expect(customers).toContain("filteredTopCustomers");
    expect(customers).toContain("filterType");
    expect(customers).toContain("cursor-pointer");
    expect(customers).toContain("writeDashboardFilter");
    expect(customers).toContain("Mostrando {filteredTopCustomers.length} de");
  });

  it("mantém os cards de Relatórios ligados à listagem e inclui o Kanban", () => {
    expect(reports).toContain("selectedOrderFilter");
    expect(reports).toContain("filteredDashboardOrders");
    expect(reports).toContain("kanban_em_producao");
    expect(reports).toContain("cursor-pointer");
    expect(reports).toContain("writeDashboardFilter");
    expect(reports).toContain("Mostrando {recentOrders.length} de {filteredDashboardOrders.length}");
  });
});
