import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { isNewOrderStatus } from "../client/src/lib/newOrderStatus";

const router = readFileSync("server/quotationsRouter.ts", "utf8");

describe("fluxo inicial de pedidos convertidos de orçamento", () => {
  it("manda conversões aprovadas para a mesma fila inicial de Novos Pedidos", () => {
    expect(router).toContain('const initialOrderStatus = q.paymentMethod === "pagar_na_retirada"');
    expect(router).toContain('? "pagamento_retirada"');
    expect(router).toContain(': "pagamento_aprovado";');
    expect(router).toContain("status: initialOrderStatus");
    expect(isNewOrderStatus("pagamento_aprovado")).toBe(true);
    expect(isNewOrderStatus("pagamento_retirada")).toBe(true);
  });

  it("não transforma aprovação comercial em pagamento confirmado", () => {
    expect(router).toContain('paymentStatus: "pendente"');
    expect(router).toContain("A aprovação comercial não simula pagamento");
  });

  it("preserva vendedor ou responsável administrativo no pedido convertido", () => {
    expect(router).toContain("sellerName: q.sellerId ? responsibleName : null");
    expect(router).toContain('salesOwnerType: q.sellerId ? "seller" : "admin"');
    expect(router).toContain("salesOwnerName: responsibleName");
    expect(router).toContain("sellerId: q.sellerId");
  });
});
