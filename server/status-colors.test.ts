import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ORDER_STATUS_COLORS, PRE_PRODUCTION_STATUS_COLORS, PRODUCTION_STATUS_COLORS } from "../client/src/lib/statusStyles";

const source = (relativePath: string) => readFileSync(resolve(import.meta.dirname, "..", relativePath), "utf8");

describe("paleta operacional de status", () => {
  it("mantém liberação comercial rosa e Pré-Impressão amarela", () => {
    expect(PRE_PRODUCTION_STATUS_COLORS.aguardando_liberacao_comercial).toBe("bg-pink-100 text-pink-800 border-pink-200");
    expect(PRE_PRODUCTION_STATUS_COLORS.liberado_analise).toBe("bg-amber-100 text-amber-800 border-amber-200");
  });

  it("define cores para todos os status principais do pedido", () => {
    expect(Object.keys(ORDER_STATUS_COLORS)).toEqual(expect.arrayContaining([
      "aguardando_pagamento", "pagamento_aprovado", "pagamento_retirada", "analisando",
      "com_problemas", "em_producao", "pronto_entrega", "pronto_retirada",
      "saiu_entrega", "em_transporte", "entregue", "cancelado",
    ]));
    expect(ORDER_STATUS_COLORS.cancelado).toBe("bg-red-100 text-red-800 border-red-200");
  });

  it("mantém as etapas de produção com cores distintas e estáveis", () => {
    expect(PRODUCTION_STATUS_COLORS.pendente).toBe("border-gray-200 bg-gray-100 text-gray-700");
    expect(PRODUCTION_STATUS_COLORS.impresso).toBe("border-blue-200 bg-blue-50 text-blue-700");
    expect(PRODUCTION_STATUS_COLORS.acabamento_finalizado).toBe("border-green-200 bg-green-50 text-green-700");
  });

  it("usa o mapa compartilhado nas telas de pedido e não cria mapas locais conflitantes", () => {
    const screens = [
      "client/src/pages/admin/AdminOrders.tsx",
      "client/src/pages/admin/AdminCustomers.tsx",
      "client/src/pages/admin/AdminPreImpressao.tsx",
      "client/src/pages/admin/AdminOrderDetail.tsx",
      "client/src/pages/cliente/MyAccountPage.tsx",
      "client/src/pages/cliente/OrderDetailPage.tsx",
      "client/src/pages/ecommerce/GuestOrderTracking.tsx",
      "client/src/pages/ecommerce/OrderConfirmation.tsx",
      "client/src/pages/erp/ERPDashboard.tsx",
      "client/src/pages/erp/ProductionDashboard.tsx",
    ];
    for (const screen of screens) expect(source(screen)).toContain("@/lib/statusStyles");
    expect(source("client/src/pages/admin/AdminCustomers.tsx")).not.toContain("const ORDER_STATUS_COLORS:");
    expect(source("client/src/pages/admin/AdminPreImpressao.tsx")).not.toContain("const ORDER_STATUS_COLOR:");
    const customerOrderDetail = source("client/src/pages/cliente/OrderDetailPage.tsx");
    expect(customerOrderDetail).not.toContain("bg-pink-50 rounded-lg border border-pink-200 mb-5");
    expect(customerOrderDetail).not.toContain("w-8 h-8 rounded-full bg-pink-600");
  });
});
