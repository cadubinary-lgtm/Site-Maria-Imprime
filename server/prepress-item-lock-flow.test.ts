import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const source = readFileSync(resolve(process.cwd(), "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const sharedCardSource = readFileSync(resolve(process.cwd(), "client/src/components/orders/OrderItemWorkflowCard.tsx"), "utf8");

describe("fluxo operacional por item", () => {
  it("normaliza itens impressos/acabados para Em Produção", () => {
    expect(source).toContain('"impresso", "acabamento_finalizado"].includes(item.preProductionStatus)');
    expect(source).toContain('label: "Em Produção"');
  });

  it("bloqueia item enviado e troca o texto da ação", () => {
    expect(source).toContain("const isItemSentToProduction");
    expect(source).toContain('isItemSentToProduction ? "Item já enviado" : "Enviar para Produção"');
    expect(source).toContain("disabled={disabled || isItemSentToProduction || !arteFinalAprovada || productionMutation.isPending}");
    expect(source).toContain('disabled={disabled}');
  });

  it("mantém accordion fechado para itens já enviados na visão operacional", () => {
    expect(source).toContain("OrderItemWorkflowCard");
    expect(source).toContain("getInitiallyCollapsedItemIndexes");
    expect(sharedCardSource).toContain("aria-expanded={isExpanded}");
    expect(sharedCardSource).toContain("isExpanded && children");
  });

  it("expõe aviso de refação sem reutilizar status de pós-produção", () => {
    expect(source).toContain('Refazendo Material');
    expect(source).toContain("correctionAction");
  });
});
