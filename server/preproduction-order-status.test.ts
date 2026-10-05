import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

describe("transição de status da pré-impressão", () => {
  const router = readFileSync("server/routers.ts", "utf8");
  const detail = readFileSync("client/src/pages/admin/AdminOrderDetail.tsx", "utf8");
  const customerDetail = readFileSync("client/src/pages/cliente/OrderDetailPage.tsx", "utf8");
  const updatePreProduction = router.slice(
    router.indexOf("updatePreProductionStatus:"),
    router.indexOf("triggerProductionStart:")
  );
  const triggerProduction = router.slice(
    router.indexOf("triggerProductionStart:"),
    router.indexOf("updateProductionStatus:")
  );
  const sendToProduction = router.slice(
    router.indexOf("sendToProduction:"),
    router.indexOf("// ERP KPIs")
  );

  it("mantém o status geral quando o operador apenas aprova a arte do item", () => {
    expect(updatePreProduction).toContain('preProductionStatus: input.preProductionStatus');
    expect(updatePreProduction).not.toContain('status: "em_producao"');
    expect(updatePreProduction).toContain("A aprovação de arte é estritamente do item");
  });

  it("mantém o item aprovado na fila com produção pendente ao confirmar Produzir", () => {
    expect(triggerProduction).toContain('preProductionStatus: "arte_final_aprovada"');
    expect(triggerProduction).toContain('status: "analisando"');
    expect(triggerProduction).toContain('productionStatus: "pendente"');
    expect(detail).toContain("setShowProductionConfirm(true)");
    expect(detail).toContain("productionMutation.mutateAsync({ orderItemId, orderId })");
  });

  it("exige todos os itens aprovados antes do envio global para produção", () => {
    expect(sendToProduction).toContain('i.preProductionStatus === "arte_final_aprovada" || i.preProductionStatus === "em_producao"');
    expect(sendToProduction).toContain('preProductionStatus: "em_producao"');
    expect(sendToProduction).toContain('status: "em_producao"');
    expect(detail).toContain('totalItems ?? 1) > 1');
    expect(detail).toContain('Enviar para Produção');
  });

  it("mantém a ação consolidada visível enquanto o pedido multi-item aguarda aprovações", () => {
    expect(detail).toContain('id="multi-item-production-action"');
    expect(detail).toContain("approvedCount");
    expect(detail).toContain("pendingCount");
    expect(detail).toContain("comando global do rodapé");
    expect(detail).toContain('"▶ Produzir item"');
    expect(detail).not.toContain("if (!allApproved && !hasCorrectionPending && !hasRefused && !hasPending) return null;");
  });

  it("libera o item individual sem alterar o status global em pedidos multi-item", () => {
    expect(triggerProduction).toContain('set({ preProductionStatus: "arte_final_aprovada" } as any)');
    expect(triggerProduction).toContain('set({ status: "analisando", productionStatus: "pendente" } as any)');
    expect(detail).toContain('productionMutation.mutate({ orderItemId, orderId })');
    expect(detail).toContain("O comando global do rodapé");
  });

  it("mostra o status de cada produto no acompanhamento do cliente", () => {
    expect(customerDetail).toContain("ITEM_STATUS_LABELS");
    expect(customerDetail).toContain("getItemStatus(item)");
    expect(customerDetail).toContain("itemStatus.label");
    expect(customerDetail).toContain('"Em produção"');
  });
});
