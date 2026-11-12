import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const routerSource = readFileSync(resolve(root, "server/routers.ts"), "utf8");
const expeditionSource = readFileSync(resolve(root, "server/expeditionRouter.ts"), "utf8");
const productionSource = readFileSync(resolve(root, "client/src/pages/admin/AdminStatusProducao.tsx"), "utf8");
const thermalButtonSource = readFileSync(resolve(root, "client/src/components/expedition/ThermalLabelButton.tsx"), "utf8");
const customerSource = readFileSync(resolve(root, "client/src/pages/cliente/OrderDetailPage.tsx"), "utf8");
const orderDetailSource = readFileSync(resolve(root, "client/src/pages/admin/AdminOrderDetail.tsx"), "utf8");
const dbSource = readFileSync(resolve(root, "server/db.ts"), "utf8");
const productionWorkflowSource = dbSource.slice(dbSource.indexOf(': options?.workflow === "production"'), dbSource.indexOf(': options?.workflow === "production"') + 1300);

describe("status pronto por item após acabamento", () => {
  it("usa o nome físico correto da coluna de etiqueta no detalhe administrativo", () => {
    expect(routerSource).toContain("e.etiqueta_impressa as etiquetaImpressa");
    expect(routerSource).not.toContain("e.etiquetaImpressa as etiquetaImpressa");
  });

  it("promove o item para retirada ou envio somente depois da impressão da etiqueta", () => {
    expect(routerSource).toContain('const isPickupOrder = order?.shippingMethod === "pickup" || order?.shippingMethod === "retirada" || !order?.deliveryStreet;');
    expect(routerSource).toContain('const readyItemStatus = isPickupOrder ? "pronto_retirada" : "pronto_entrega";');
    expect(routerSource).toContain('const targetItemStatus = input.productionStatus === "acabamento_finalizado"\n          ? "acabamento_finalizado"');
    expect(routerSource).toContain('const allItemsReady = itemStatuses.length > 0 && itemStatuses.every((item) => ["acabamento_finalizado", readyItemStatus].includes(item.preProductionStatus ?? ""));');
    expect(routerSource).toContain('nextOrderStatus = allItemsReady ? readyItemStatus : allItemsInProduction ? "em_producao" : "analisando";');
  });

  it("atualiza o item e mantém a fila aberta até entrega ou cancelamento", () => {
    expect(expeditionSource).toContain('notInArray(orders.status, ["entregue", "cancelado"])');
    expect(expeditionSource).toContain('inArray(orderItems.preProductionStatus, ["acabamento_finalizado", "pronto_retirada", "pronto_entrega"])');
    expect(expeditionSource).toContain('inArray(orderItemExpeditions.status, ACTIVE_EXPEDITION_STATUSES)');
    expect(productionSource).toContain('const getExpeditionItemStatusLabel = (item: any) =>');
    expect(productionSource).toContain('pronto_entrega: "Pronto para envio"');
    expect(customerSource).toContain('pronto_entrega: "Pronto para envio"');
    expect(orderDetailSource).toContain('["pronto_entrega", "Pronto para envio"]');
  });

  it("mantém itens em acabamento na consulta de Status de Produção mesmo após o status macro avançar", () => {
    expect(productionWorkflowSource).toContain("sql`${orders.status} NOT IN ('entregue', 'cancelado')`");
    expect(productionWorkflowSource).toContain("production_items.preProductionStatus IN ('em_producao', 'impresso', 'acabamento_finalizado')");
    expect(productionWorkflowSource).toContain("production_items.preProductionStatus IN ('pronto_retirada', 'pronto_entrega')");
    expect(productionWorkflowSource).toContain("production_expedition.etiqueta_impressa = 1");
    expect(productionWorkflowSource).not.toContain("sql`${orders.status} NOT IN ('pronto_entrega', 'pronto_retirada', 'saiu_entrega', 'em_transporte', 'entregue', 'cancelado')`");
  });

  it("não coloca pedido que só tem refação ativa em Pendente", () => {
    expect(productionWorkflowSource).not.toContain('eq(orders.status, "em_producao")');
    expect(routerSource).toContain('production_items.preProductionStatus IN (\'em_producao\', \'impresso\', \'acabamento_finalizado\')');
    expect(routerSource).not.toContain('eq(ordersTable.status, "em_producao"),\n          sql`EXISTS');
  });

  it("oferece reimpressão individual no detalhe do pedido", () => {
    expect(expeditionSource).toContain('const readyStatus = item.shippingMethod === "retirada"');
    expect(expeditionSource).toContain('set({ preProductionStatus: readyStatus as any, updatedAt: now } as any)');
    expect(expeditionSource).toContain('labelPrintCount: sql`${orderItemExpeditions.labelPrintCount} + 1`');
    expect(orderDetailSource).toContain("Etiqueta deste item");
    expect(orderDetailSource).toContain("<ThermalLabelButton");
    expect(orderDetailSource).toContain("(Boolean(item.etiquetaImpressa) || Number(item.labelPrintCount ?? 0) > 0)");
    expect(orderDetailSource).toContain("Já impressa · {item.labelPrintCount ?? 1}x");
    expect(orderDetailSource).toContain("orderItemId: item.id");
  });

  it("não exibe a etiqueta cinza Em Produção dentro do bloco Pré-impressão", () => {
    expect(orderDetailSource).not.toContain('border-gray-300 bg-gray-200 text-[10px] text-gray-700">Em Produção</Badge>');
    expect(orderDetailSource).toContain('<span className="text-[10px] text-gray-500">Status:</span>');
  });

  it("renderiza Já Impressos diretamente a partir dos itens de expedição", () => {
    expect(productionSource).toContain('() => expeditionItems.filter((item: any) => !["entregue", "cancelado"].includes(item.orderStatus))');
    expect(productionSource).toContain('labelPrintFilter === "printed"');
    expect(productionSource).toContain('aria-label="Etiquetas já impressas"');
    expect(productionSource).toContain('Fila prioritária');
    expect(productionSource).not.toContain('labelPrintFilter !== "printed" && <section');
  });

  it("mantém a prévia e o card de acabamento na fila Já Impressos com reimpressão", () => {
    expect(productionSource).toContain('className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"');
    expect(productionSource).toContain("getProductionPreviewUrl(item)");
    expect(productionSource).toContain('id={`printed-label-${item.orderItemId}`}');
    expect(productionSource).toContain('<ThermalLabelButton item={item} compact className="h-8 shrink-0 px-2" />');
    expect(thermalButtonSource).toContain('compact ? (isReprint ? "Reimprimir" : "Etiqueta")');
  });

  it("mantém a seleção em lote somente na aba Já Impressos", () => {
    expect(productionSource).toContain('{labelPrintFilter === "printed" && visibleExpeditionItems.length > 0 && (');
    expect(productionSource).toContain('aria-label="Impressão em lote de etiquetas"');
    expect(productionSource).toContain('id="select-all-production-labels"');
  });

  it("exibe o título Etiquetas de expedição somente em Já Impressos", () => {
    expect(productionSource).toContain('(finishedExpeditionItems.length > 0 || quickCardFilter === "acabamento_finalizado") && (');
    expect(productionSource).toContain("Etiquetas de expedição");
    expect(productionSource).toContain("As filas pendente e já impressa permanecem disponíveis para conferência.");
    expect(productionSource).toContain('aria-label="Estado de impressão das etiquetas"');
  });

  it("persiste e expõe um protocolo de entrega distinto para cada item", () => {
    expect(routerSource).toContain('deliveryProtocol: JSON.stringify(protocol)');
    expect(routerSource).toContain('e.delivery_protocol as deliveryProtocol');
    expect(routerSource).toContain('deliveryProtocol: null');
    expect(expeditionSource).toContain('deliveryProtocol: orderItemExpeditions.deliveryProtocol');
    expect(orderDetailSource).toContain("Entrega deste item confirmada");
    expect(orderDetailSource).toContain("item.deliveryProtocol");
  });
});
