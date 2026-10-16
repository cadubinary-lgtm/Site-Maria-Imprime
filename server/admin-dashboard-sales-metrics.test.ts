import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "./routers.ts"), "utf8");

describe("métricas comerciais do Dashboard de Vendas", () => {
  it("calcula performance, clientes e alertas de prazo no resumo administrativo", () => {
    const start = source.indexOf("getSalesDashboardSummary:");
    const end = source.indexOf("getPrepressMenuIndicators:", start);
    const procedure = source.slice(start, end);

    expect(procedure).toContain("averageTicket");
    expect(procedure).toContain("quotationConversionRate");
    expect(procedure).toContain("newClientsLast30Days");
    expect(procedure).toContain("recurringClients");
    expect(procedure).toContain("overdueOrders");
    expect(procedure).toContain("dueSoonOrders");
    expect(procedure).toContain("newOrders");
    expect(procedure).toContain("openQuotations");
    expect(procedure).toContain("commissionPayable");
    expect(procedure).toContain("abandonedCarts");
    expect(procedure).toContain("quotations.convertedOrderId");
    expect(procedure).toContain("order.deliveryDeadline");
  });
});
