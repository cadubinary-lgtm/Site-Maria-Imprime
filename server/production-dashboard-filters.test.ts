import { describe, expect, it } from "vitest";
import { filterAndSortProductionOrders } from "../client/src/lib/production-dashboard-filters";

const orders = [
  { orderNumber: "PD-100", status: "analisando", createdAt: "2026-08-01", totalPrice: "100" },
  { orderNumber: "PD-200", status: "em_producao", createdAt: "2026-08-03", totalPrice: "300" },
  { orderNumber: "PD-300", status: "analisando", createdAt: "2026-08-02", totalPrice: "200" },
];

describe("filtros do dashboard de produção", () => {
  it("filtra por número e status", () => {
    expect(filterAndSortProductionOrders(orders, { query: "300", status: "analisando", sort: "newest" }).map((order) => order.orderNumber)).toEqual(["PD-300"]);
  });

  it("ordena por maior valor sem alterar a fila selecionada", () => {
    expect(filterAndSortProductionOrders(orders, { query: "", status: "analisando", sort: "highest_value" }).map((order) => order.orderNumber)).toEqual(["PD-300", "PD-100"]);
  });

  it("respeita o intervalo de datas junto com os demais filtros", () => {
    const result = filterAndSortProductionOrders(orders, {
      query: "",
      status: "all",
      sort: "newest",
      from: new Date("2026-08-02T00:00:00"),
      to: new Date("2026-08-02T23:59:59"),
    });
    expect(result.map((order) => order.orderNumber)).toEqual(["PD-300"]);
  });

  it("mantém pedido misto na fila quando apenas um item está em produção", () => {
    const mixed = [{
      orderNumber: "PD-400",
      status: "analisando",
      createdAt: "2026-08-04",
      totalPrice: "400",
      prepressItems: [
        { preProductionStatus: "em_producao" },
        { preProductionStatus: "liberado_analise" },
      ],
    }];
    expect(filterAndSortProductionOrders(mixed, { query: "", status: "em_producao", sort: "newest" }).map((order) => order.orderNumber)).toEqual(["PD-400"]);
  });

  it("trata em_producao como Pendente no filtro operacional", () => {
    const mixed = [{
      orderNumber: "PD-401",
      status: "em_producao",
      createdAt: "2026-08-04",
      totalPrice: "400",
      prepressItems: [{ preProductionStatus: "em_producao" }, { preProductionStatus: "impresso" }],
    }];
    expect(filterAndSortProductionOrders(mixed, { query: "", status: "pendente", sort: "newest" }).map((order) => order.orderNumber)).toEqual(["PD-401"]);
  });
});
