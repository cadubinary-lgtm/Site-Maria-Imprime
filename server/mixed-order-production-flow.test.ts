import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { deriveCustomerOrderStatus } from "./db";

const root = process.cwd();
const statusPage = readFileSync(resolve(root, "client/src/pages/admin/AdminStatusProducao.tsx"), "utf8");
const detailPage = readFileSync(resolve(root, "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const prepressPage = readFileSync(resolve(root, "client/src/pages/admin/AdminPreImpressao.tsx"), "utf8");
const router = readFileSync(resolve(root, "server/routers.ts"), "utf8");
const database = readFileSync(resolve(root, "server/db.ts"), "utf8");
const expedition = readFileSync(resolve(root, "server/expeditionRouter.ts"), "utf8");

describe("fluxo de pedido com múltiplos itens", () => {
  it("filtra e avança cada item com seu próprio orderItemId", () => {
    expect(statusPage).toContain("(order.prepressItems ?? []).some((item: any) => [\"em_producao\", \"impresso\", \"acabamento_finalizado\"]");
    expect(statusPage).toContain("orderItemId: itemId");
    expect(router).toContain("orderItemId: z.number().optional()");
    expect(router).toContain("eq(orderItemsT.id, input.orderItemId)");
  });

  it("direciona a mensagem para o telefone do cliente e não para um WhatsApp genérico", () => {
    expect(detailPage).toContain("customerData?.addrPhone");
    expect(detailPage).toContain("https://wa.me/${whatsappNumber}?text=");
    expect(detailPage).not.toContain("https://wa.me/?text=");
  });

  it("mantém o histórico de cada item fechado por padrão", () => {
    expect(detailPage).toContain("const [isHistoryExpanded, setIsHistoryExpanded] = useState(false)");
    expect(detailPage).toContain('aria-expanded={isHistoryExpanded}');
    expect(prepressPage).toContain("(order.prepressItems ?? []).some((item: any) => PREPRESS_ITEM_STATUSES.has(item.preProductionStatus)");
  });

  it("mantém no Status de Produção um pedido analisando quando qualquer item já entrou na produção", () => {
    expect(database).toContain('options?.workflow === "production"');
    expect(database).toContain("EXISTS (\n              SELECT 1 FROM orderItems production_items");
    expect(database).toContain("production_items.preProductionStatus IN ('em_producao', 'impresso', 'acabamento_finalizado')");
    expect(router).toContain("allItemsInProduction = productionStages.length > 0 && productionStages.every");
    expect(router).toContain('set({ status: allItemsInProduction ? "em_producao" : "analisando", productionStatus }');
  });

  it("bloqueia uma mudança global para Em Produção enquanto existir item fora da produção", () => {
    expect(database).toContain('const blockedProductionTransition = requestedStatus === "em_producao" && hasItemOutsideProduction;');
    expect(database).toContain('const persistedStatus = blockedProductionTransition ? "analisando" : requestedStatus;');
    expect(database).toContain('&& !blockedProductionTransition');
  });

  it("mantém cada etiqueta e checkbox dentro do card do item finalizado", () => {
    expect(statusPage).toContain("const expeditionItem = itemsReadyForExpedition.find");
    expect(statusPage).toContain("Etiqueta deste item");
    expect(statusPage).toContain("<ThermalLabelButton item={expeditionItem} compact />");
    expect(statusPage).not.toContain("Produtos finalizados e etiquetas");
  });

  it("não promove o pedido antes de todos os itens alcançarem a etapa de expedição", () => {
    const threeItems = [
      { preProductionStatus: "acabamento_finalizado", expeditionStatus: "entregue" },
      { preProductionStatus: "acabamento_finalizado", expeditionStatus: "em_transporte" },
      { preProductionStatus: "refazendo_material", correctionAction: "rework", expeditionStatus: "aguardando_expedicao" },
    ];
    expect(deriveCustomerOrderStatus("entregue", threeItems)).toBe("em_producao");
    expect(deriveCustomerOrderStatus("em_producao", [
      { preProductionStatus: "acabamento_finalizado", expeditionStatus: "entregue" },
      { preProductionStatus: "acabamento_finalizado", expeditionStatus: "entregue" },
      { preProductionStatus: "acabamento_finalizado", expeditionStatus: "entregue" },
    ])).toBe("entregue");
    expect(expedition).toContain("allItemsAtRequestedStage");
    expect(expedition).toContain("nextOrderStatus");
  });

  it("mantém a refação isolada e remove o item refeito da fila normal", () => {
    expect(prepressPage).toContain('item.correctionAction !== "rework"');
    expect(prepressPage).toContain('item.preProductionStatus !== "refazendo_material"');
    expect(router).toContain('preProductionStatus: isRework ? "refazendo_material" : input.preProductionStatus');
    expect(router).toContain("eq(orderItemExpeditionsT.orderItemId, input.orderItemId)");
  });
});
