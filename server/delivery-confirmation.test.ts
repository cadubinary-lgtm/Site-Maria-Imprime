import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(process.cwd());
const dbSource = readFileSync(resolve(root, "server/db.ts"), "utf8");
const routerSource = readFileSync(resolve(root, "server/routers.ts"), "utf8");
const financialRouterSource = readFileSync(resolve(root, "server/routers-financeiro.ts"), "utf8");
const dialogSource = readFileSync(resolve(root, "client/src/components/orders/DeliveryConfirmationDialog.tsx"), "utf8");
const detailSource = readFileSync(resolve(root, "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const kanbanSource = readFileSync(resolve(root, "client/src/pages/admin/AdminKanban.tsx"), "utf8");
const withdrawalSource = readFileSync(resolve(root, "client/src/pages/admin/FinanceiroPagamentosRetirada.tsx"), "utf8");
const schemaSource = readFileSync(resolve(root, "drizzle/schema.ts"), "utf8");

const protocolFields = ["pickupType", "responsibleName", "cpf", "relationship", "deliveredAt"];

describe("confirmação de entrega e protocolo", () => {
  it("exige o protocolo no helper de banco e grava o horário do servidor", () => {
    expect(dbSource).toContain('persistedStatus === "entregue"');
    expect(dbSource).toContain("A confirmação de entrega exige tipo de retirada");
    expect(dbSource).toContain('deliveredBy: actor?.name?.trim() || "Sistema"');
    expect(schemaSource).toContain('deliveryProtocol: longtext("delivery_protocol")');
  });

  it("aceita o protocolo nas rotas checkout, admin e financeira", () => {
    expect(routerSource.match(/deliveryProtocol: z\.object/g)?.length).toBeGreaterThanOrEqual(2);
    expect(routerSource).toContain('"entregue", "cancelado"]');
    expect(financialRouterSource).toContain("atualizarStatusRetirada");
    expect(financialRouterSource).toContain("deliveryProtocol");
    expect(financialRouterSource).toContain('newOrderStatus === "entregue"');
  });

  it("mantém os cinco campos obrigatórios no modal", () => {
    for (const field of protocolFields) expect(dialogSource).toContain(field);
    expect(dialogSource).toContain("Confirmar Entrega");
    expect(dialogSource).toContain("Retirado pelo Cliente");
    expect(dialogSource).toContain("Retirado por Terceiros");
  });

  it("intercepta Entregue no detalhe, Kanban e Pagamentos na Retirada", () => {
    expect(detailSource).toContain('if (newStatus === "entregue")');
    expect(detailSource).toContain("DeliveryConfirmationDialog");
    expect(kanbanSource).toContain('if (nextStatus === "entregue")');
    expect(kanbanSource).toContain('if (colId === "entregue")');
    expect(kanbanSource).toContain("DeliveryConfirmationDialog");
    expect(withdrawalSource).toContain('if (nextStatus === "entregue")');
    expect(withdrawalSource).toContain('"Receber"');
    expect(withdrawalSource).toContain('"Entregue"');
    expect(withdrawalSource).toContain("Ver Protocolo de Entrega");
    expect(withdrawalSource).toContain("Retirado por:");
    expect(withdrawalSource).toContain("Entregue por:");
  });
});
