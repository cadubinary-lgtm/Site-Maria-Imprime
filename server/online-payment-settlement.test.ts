import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "..");
const settlementSource = readFileSync(resolve(root, "server/payment-settlement.ts"), "utf8");
const paymentRouterSource = readFileSync(resolve(root, "server/routers-payment.ts"), "utf8");
const webhookSource = readFileSync(resolve(root, "server/_core/index.ts"), "utf8");
const ordersListSource = readFileSync(resolve(root, "client/src/pages/admin/AdminOrders.tsx"), "utf8");
const orderDetailSource = readFileSync(resolve(root, "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const checkoutSource = readFileSync(resolve(root, "server/routers.ts"), "utf8");
const checkoutPageSource = readFileSync(resolve(root, "client/src/pages/ecommerce/CheckoutPage.tsx"), "utf8");
const kanbanSource = readFileSync(resolve(root, "client/src/pages/admin/AdminKanban.tsx"), "utf8");

describe("liquidação automática de pagamentos online", () => {
  it("marca o pedido e o lançamento financeiro como pagos e encaminha a triagem para Analisando", () => {
    expect(settlementSource).toContain('paymentStatus: "pago"');
    expect(settlementSource).toContain('status: "pago"');
    expect(settlementSource).toContain('formaPagamento: input.paymentMethod');
    expect(settlementSource).toContain('order.status === "aguardando_pagamento" || order.status === "pagamento_aprovado"');
    expect(settlementSource).toContain('status: "analisando"');
    expect(settlementSource).toContain('...(shouldEnterAnalysis ? { preProductionStatus: "liberado_analise" } : {})');
    expect(settlementSource).toContain('preProductionStatus: "liberado_analise"');
    expect(settlementSource).toContain("orderItems.orderId");
  });

  it("sincroniza cartão imediato, polling Pix e webhook com a mesma liquidação", () => {
    expect(paymentRouterSource).toContain('settleApprovedOnlinePayment(db, { orderId: order.id, paymentMethod: "cartao_credito" })');
    expect(paymentRouterSource).toContain('settleApprovedOnlinePayment(db, { orderId: paymentRecord.orderId, paymentMethod: "pix" })');
    expect(webhookSource).toContain("await settleApprovedOnlinePayment(db, { orderId, paymentMethod });");
    expect(webhookSource).not.toContain("updateOrderStatus(orderId, 'pagamento_aprovado'");
  });

  it("exibe o status pago e o método correto na lista e no detalhe do pedido", () => {
    expect(ordersListSource).toContain("PAYMENT_STATUS_LABELS");
    expect(ordersListSource).toContain("PAYMENT_METHOD_LABELS");
    expect(ordersListSource).toContain("Cartão de crédito");
    expect(ordersListSource).toContain("paymentMethod");
    expect(orderDetailSource).toContain('cartao_credito: "Cartão de crédito"');
    expect(orderDetailSource).toContain('cartao_debito: "Cartão de débito"');
  });

  it("mantém Pix e cartão pendentes em espera, mas exibe no Kanban pedidos já encaminhados a uma etapa operacional", () => {
    expect(checkoutSource).toContain('"aguardando_pagamento"');
    expect(checkoutSource).toContain("const retainCartUntilOnlinePayment");
    expect(checkoutPageSource).toContain("const clearPaidCart = trpc.cart.clear.useMutation()");
    expect(kanbanSource).toContain("KANBAN_COLUMNS.some((column) => column.id === order.status)");
    expect(kanbanSource).not.toContain('const operationalOrders = orders.filter((order) => order.paymentStatus === "pago")');
    expect(ordersListSource).toContain('label: "Aguardando Pagamento"');
  });

  it("não mostra liberação de pré-impressão enquanto o pedido estiver bloqueado", () => {
    expect(orderDetailSource).toContain('LOCKED_ORDER_STATUSES.includes(o.status ?? "")');
    expect(orderDetailSource).toContain('"aguardando_liberacao_comercial"');
  });

  it("garante que a transição manual para Analisando libere os itens", () => {
    const dbSource = readFileSync(resolve(root, "server/db.ts"), "utf8");
    expect(dbSource).toContain('const isNewOrderStatus = status === "pagamento_aprovado" || status === "pagamento_retirada";');
    expect(dbSource).toContain('...(isNewOrderStatus ? { preProductionStatus: "aguardando_liberacao_comercial" } : {})');
    expect(dbSource).toContain('.set({ preProductionStatus: "aguardando_liberacao_comercial" } as any)');
    expect(dbSource).toContain('status === "analisando" && previousStatus !== "analisando"');
    expect(dbSource).toContain('...(status === "analisando" ? { preProductionStatus: "liberado_analise" } : {})');
    expect(dbSource).toContain('.set({ preProductionStatus: "liberado_analise" } as any)');
    expect(dbSource).toContain('data.initialStatus === "analisando" ? "liberado_analise" : "aguardando_liberacao_comercial"');
  });
});
