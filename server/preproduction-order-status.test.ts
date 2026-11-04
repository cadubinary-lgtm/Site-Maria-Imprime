import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { deriveCustomerOrderStatus } from "./db";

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
    expect(updatePreProduction).toContain('preProductionStatus: isRework ? "refazendo_material" : input.preProductionStatus');
    expect(updatePreProduction).not.toContain('db.update(ordersT).set({ status: "em_producao"');
    expect(updatePreProduction).toContain("where(eq(orderItemsT.id, input.orderItemId))");
  });

  it("libera o item selecionado para produção e mantém os demais independentes", () => {
    expect(triggerProduction).toContain('preProductionStatus: "em_producao"');
    expect(triggerProduction).toContain('allItemsInProduction');
    expect(triggerProduction).toContain('status: allItemsInProduction ? "em_producao" : "analisando"');
    expect(triggerProduction).toContain('productionStatus = allItemsInProduction');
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
    expect(detail).toContain('Enviar para Produção');
    expect(detail).not.toContain("if (!allApproved && !hasCorrectionPending && !hasRefused && !hasPending) return null;");
  });

  it("libera o item individual sem alterar o status global em pedidos multi-item", () => {
    expect(triggerProduction).toContain('preProductionStatus: "em_producao"');
    expect(triggerProduction).toContain('status: allItemsInProduction ? "em_producao" : "analisando"');
    expect(triggerProduction).toContain('productionStatus } as any');
    expect(detail).toContain('productionMutation.mutateAsync({ orderItemId, orderId })');
    expect(detail).toContain("O comando global do rodapé");
  });

  it("promove o pedido quando o último item é enviado e os demais já avançaram", () => {
    expect(triggerProduction).toContain('"pronto_entrega", "pronto_retirada", "saiu_entrega", "em_transporte", "entregue"');
    expect(triggerProduction).toContain('status: allItemsInProduction ? "em_producao" : "analisando"');
  });

  it("mostra o status de cada produto no acompanhamento do cliente", () => {
    expect(customerDetail).toContain("ITEM_STATUS_LABELS");
    expect(customerDetail).toContain("getItemStatus(item, order.status)");
    expect(customerDetail).toContain("itemStatus.label");
    expect(customerDetail).toContain('"Em produção"');
  });

  it("mantém o macro em Analisando até todos os itens entrarem em produção", () => {
    expect(deriveCustomerOrderStatus("em_producao", [
      { preProductionStatus: "em_producao" },
      { preProductionStatus: "liberado_analise" },
    ])).toBe("analisando");
    expect(deriveCustomerOrderStatus("analisando", [
      { preProductionStatus: "em_producao" },
      { preProductionStatus: "em_producao" },
    ])).toBe("em_producao");
  });
});
