import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const cashFlowSource = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/FinanceiroFluxoCaixa.tsx"), "utf8");
const financeiroRouterSource = readFileSync(resolve(import.meta.dirname, "routers-financeiro.ts"), "utf8");
const installmentsSource = readFileSync(resolve(import.meta.dirname, "order-payment-installments.ts"), "utf8");
const sellersSource = readFileSync(resolve(import.meta.dirname, "sellersRouter.ts"), "utf8");
const schemaSource = readFileSync(resolve(import.meta.dirname, "../drizzle/schema.ts"), "utf8");

describe("resumo financeiro administrativo", () => {
  it("formata métodos de pagamento sem expor identificadores técnicos", () => {
    expect(source).toContain('credit_card: "Cartão de débito/crédito"');
    expect(source).toContain('pagar_na_retirada: "Pagamento na retirada"');
    expect(source).toContain("formatPaymentMethod(o.paymentMethod)");
  });

  it("comunica frete gratuito e total na identidade rosa", () => {
    expect(source).toContain('isPickupShipping || (Number.isFinite(shippingAmount) && shippingAmount > 0) ? fmt(shippingAmount) : "Grátis"');
    expect(source).toContain('text-pink-700');
    expect(source).toContain('text-pink-600');
  });

  it("agrupa a composição financeira em uma estrutura anunciada", () => {
    expect(source).toContain('role="list" aria-label="Composição financeira do pedido"');
    expect(source).toContain('role="listitem"');
  });

  it("alinha o status ao lado de Pagamento e mantém Método no segundo bloco", () => {
    expect(source).toContain('className="flex items-center gap-2"');
    expect(source).toContain('>Pagamento:</p>');
    expect(source).toContain("formatPaymentMethod(o.paymentMethod)");
    expect(source).toContain('>Método:</p>');
    expect(source).toContain('o.paymentStatus === "pago" ? "text-emerald-700"');
    expect(source).toContain('grid grid-cols-1 gap-3 px-4 py-3 sm:grid-cols-2');
    expect(source).toContain('text-pink-500" aria-hidden="true" />');
    expect(source).toContain('inline-flex items-center leading-none text-sm font-semibold');
  });

  it("permite receber o pagamento no pedido e sincroniza o Gerenciador Financeiro", () => {
    expect(source).toContain("Receber pagamento");
    expect(source).toContain("Confirmar Pagamento");
    expect(source).toContain("trpc.financeiro.confirmarPagamento.useMutation");
    expect(source).toContain("formaPagamento: receivedPaymentMethod");
    expect(source).toContain('role="radiogroup" aria-label="Forma de pagamento recebida"');
    expect(source).toContain("RECEIVED_PAYMENT_OPTIONS");
    expect(source).toContain("utils.financeiro.getContasReceber.invalidate()");
    expect(source).toContain("utils.financeiro.getContasRecebidas.invalidate()");
    expect(source).toContain("utils.gerenciadorFinanceiro.getDashboardMetrics.invalidate()");
    expect(source).toContain("Pagamento confirmado e recibo gerado");
    expect(source).toContain("/admin/financeiro/recibos/${data.receiptId}/imprimir");
    expect(source).toContain("receivedPaymentAmount");
    expect(source).toContain("valorRecebido: normalizedAmount");
  });

  it("persiste o recebimento no pedido, nas contas financeiras e no recibo vinculado", () => {
    expect(financeiroRouterSource).toContain("confirmarPagamento: adminOrManusAuthProcedure");
    expect(financeiroRouterSource).toContain('paymentStatus: isPartial ? "parcial" : "pago"');
    expect(financeiroRouterSource).toContain("paymentMethod: input.formaPagamento");
    expect(financeiroRouterSource).toContain('status: isPartial ? "a_receber" : "pago"');
    expect(financeiroRouterSource).toContain("dataPagamento: isPartial ? null : paidAt");
    expect(financeiroRouterSource).toContain("ensurePaymentReceipt(");
    expect(financeiroRouterSource).toContain("receiptId: receipt.id");
    expect(financeiroRouterSource).toContain("valorRecebido: z.number().positive");
    expect(financeiroRouterSource).toContain('paymentStatus: isPartial ? "parcial" : "pago"');
    expect(financeiroRouterSource).toContain("amountDue: newAmountDue.toFixed(2)");
  });

  it("exibe alerta operacional quando o pedido está pronto para entrega ou retirada", () => {
    expect(source).toContain('o.status === "pronto_entrega" || o.status === "pronto_retirada"');
    expect(source).toContain("Pedido Pronto! Verifique se há saldo devedor pendente");
  });

  it("integra o sinal nas contas recebidas, contas a receber e fluxo de caixa", () => {
    expect(financeiroRouterSource).toContain('eq(orders.paymentStatus, "parcial")');
    expect(financeiroRouterSource).toContain('valor: order.paymentStatus === "parcial" ? (order.amountDue ?? "0") : order.totalPrice');
    expect(financeiroRouterSource).toContain('valor: order.paymentStatus === "parcial" ? (order.amountPaid ?? "0") : order.totalPrice');
    expect(financeiroRouterSource).toContain("paymentEntries");
    expect(financeiroRouterSource).toContain("financial_record_");
    expect(financeiroRouterSource).toContain("formaPagamento: record.paymentMethod");
    expect(financeiroRouterSource).toContain("await tx.insert(financialRecords).values");
    expect(cashFlowSource).toContain("formatPaymentMethod(entry.formaPagamento)");
    expect(cashFlowSource).toContain('"Forma de pagamento"');
  });

  it("cria duas parcelas por pedido e conclui a segunda na retirada", () => {
    expect(schemaSource).toContain('export const orderPaymentInstallments = mysqlTable("orderPaymentInstallments"');
    expect(schemaSource).toContain('kind: mysqlEnum("kind", ["sinal", "entrega"])');
    expect(schemaSource).toContain('status: mysqlEnum("status", ["pendente", "aguardando_retirada", "pago"])');
    expect(sellersSource).toContain("ensureOrderPaymentInstallments(tx, createdOrderId, total)");
    expect(installmentsSource).toContain('installmentNumber: 1');
    expect(installmentsSource).toContain('installmentNumber: 2');
    expect(installmentsSource).toContain('status: "aguardando_retirada"');
    expect(financeiroRouterSource).toContain("syncOrderPaymentInstallments(tx, input.orderId, total, newAmountPaid");
    expect(financeiroRouterSource).toContain('"finalizado"');
    expect(financeiroRouterSource).toContain('notes: "Saldo final recebido; pedido finalizado na retirada."');
  });

  it("mantém finalizado aceito no histórico quando a baixa conclui o pedido", () => {
    expect(schemaSource).toContain('previousStatus", ["pagamento_aprovado", "pagamento_retirada", "analisando", "com_problemas", "em_producao", "pronto_entrega", "pronto_retirada", "saiu_entrega", "em_transporte", "entregue", "finalizado", "cancelado"]');
    expect(schemaSource).toContain('newStatus", ["pagamento_aprovado", "pagamento_retirada", "analisando", "com_problemas", "em_producao", "pronto_entrega", "pronto_retirada", "saiu_entrega", "em_transporte", "entregue", "finalizado", "cancelado"]');
    expect(financeiroRouterSource).toContain('newStatus: finalStatus');
  });

  it("não grava o status financeiro pago na coluna operacional do pedido", () => {
    expect(financeiroRouterSource).toContain(": order.status;");
    expect(financeiroRouterSource).not.toContain(': (!isPartial ? "pago" : order.status)');
  });

  it("considera pagamentos parciais nos indicadores, formas de pagamento e evolução diária", () => {
    expect(financeiroRouterSource).toContain("const periodRecords = await db.select().from(financialRecords)");
    expect(financeiroRouterSource).toContain("const paymentLines = periodRecords");
    expect(financeiroRouterSource).toContain("const receitaBruta = paymentLines.reduce");
    expect(financeiroRouterSource).toContain("line.amount * (1 - cardFeePercentage / 100)");
    expect(financeiroRouterSource).toContain("new Date(line.paidAt).toISOString()");
    expect(financeiroRouterSource).toContain("paymentStatus === \"parcial\"");
  });

  it("alimenta o Dashboard Financeiro pelos lançamentos recebidos e pelo saldo devido", () => {
    expect(financeiroRouterSource).toContain("const paymentRecords = await db.select().from(financialRecords)");
    expect(financeiroRouterSource).toContain("const totalRecebidoHoje = paymentLines");
    expect(financeiroRouterSource).toContain("const totalRecebidoMes = paymentLines");
    expect(financeiroRouterSource).toContain("order.amountDue");
    expect(financeiroRouterSource).toContain("receita: mLines.reduce");
    expect(financeiroRouterSource).toContain("new Set(mLines.map((line) => line.order!.id)).size");
  });
});
