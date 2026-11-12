import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getExpeditionSpecifications } from "../client/src/lib/expeditionLabel";

const projectFile = (relativePath: string) => readFileSync(resolve(process.cwd(), relativePath), "utf8");

describe("módulo de expedição por QR Code", () => {
  it("normaliza os dados técnicos que devem acompanhar a etiqueta", () => {
    expect(getExpeditionSpecifications({
      customDimensions: "1,20 x 0,80 m",
      selectedAttributes: JSON.stringify([{ name: "Material", value: "Lona 440g" }]),
      variationSnapshot: JSON.stringify([{ name: "Acabamento", value: "Bastão + ilhós" }]),
    })).toEqual({
      measure: "1,20 x 0,80 m",
      material: "Lona 440g",
      finish: "Bastão + ilhós",
      details: "",
    });
  });

  it("mantém a fila por item, a etiqueta térmica e os três eventos de expedição", () => {
    const routerSource = projectFile("server/expeditionRouter.ts");
    const schemaSource = projectFile("drizzle/schema.ts");
    const labelSource = projectFile("client/src/lib/expeditionLabel.ts");
    const trackingSource = projectFile("client/src/pages/expedition/ExpeditionTrackingPage.tsx");
    const statusDialogSource = projectFile("client/src/components/orders/ExpeditionStatusConfirmationDialog.tsx");
    const securitySource = projectFile("server/expeditionSecurity.ts");

    expect(schemaSource).toContain("orderItemExpeditions");
    expect(routerSource).toContain("listReadyItems");
    expect(routerSource).toContain("getTrackingItem");
    expect(routerSource).toContain("updateTrackingStatus");
    expect(routerSource).toContain('z.enum(["pronto_retirada", "em_transporte", "entregue"])');
    expect(routerSource).toContain("adminOrManusAuthProcedure");
    expect(labelSource).toContain("format: [100, 50]");
    expect(labelSource).toContain("QRCode.toDataURL");
    expect(trackingSource).toContain("Pronto para Retirada");
    expect(trackingSource).toContain("Em Transporte");
    expect(trackingSource).toContain("Entregue");
    expect(routerSource).toContain("getSecureTrackingItem");
    expect(routerSource).toContain("getMobileOperators");
    expect(routerSource).toContain("verifyTrackingPin");
    expect(routerSource).toContain("isValidExpeditionToken");
    expect(routerSource).toContain("expeditionPinHash");
    expect(routerSource).toContain("Este QR Code não está mais ativo porque este item já avançou na expedição ou o pedido foi cancelado.");
    expect(routerSource).toContain('["em_transporte", "entregue"].includes(item.expeditionStatus ?? "")');
    expect(routerSource).not.toContain('["pronto_retirada", "em_transporte", "entregue"].includes(item.expeditionStatus ?? "")');
    expect(routerSource).toContain("deliveryProtocol: z.object");
    expect(routerSource).toContain("Preencha o protocolo de confirmação da entrega antes de concluir.");
    expect(securitySource).toContain("readExpeditionToken");
    expect(securitySource).toContain("createHmac");
    expect(trackingSource).toContain("Identifique o operador");
    expect(trackingSource).toContain("isBlocked");
    expect(trackingSource).toContain("Identifique o operador");
    expect(trackingSource).toContain("QR Code expirado");
    expect(labelSource).toContain("trackingUrl");
    expect(trackingSource).toContain("DeliveryConfirmationDialog");
    expect(trackingSource).toContain('if (nextStatus === "entregue")');
    expect(trackingSource).toContain("ExpeditionStatusConfirmationDialog");
    expect(trackingSource).toContain("setStatusConfirmation(nextStatus)");
    expect(statusDialogSource).toContain("Confirmar pronto para retirada");
    expect(statusDialogSource).toContain("Confirmar envio para transporte");
    expect(statusDialogSource).toContain("Revise a operação antes de confirmar");
  });

  it("inclui a última arte aprovada como thumbnail da etiqueta térmica", () => {
    const routerSource = projectFile("server/expeditionRouter.ts");
    const approvalSource = projectFile("server/routers.ts");
    const labelSource = projectFile("client/src/lib/expeditionLabel.ts");

    expect(routerSource).toContain('inArray(orderArtPreviews.status, ["arte_final_aprovada", "arte_final_aprovada_pelo_cliente", "aprovada", "approved"])');
    expect(routerSource).toContain("approvedArtPreviewUrl");
    expect(routerSource).toContain("paymentStatus: orders.paymentStatus");
    expect(routerSource).toContain("itemNumber: itemIds.indexOf(row.orderItemId) + 1");
    expect(routerSource).toContain("itemTotal: itemIds.length");
    expect(approvalSource).toContain('status: "arte_final_aprovada"');
    expect(approvalSource).toContain('["aguardando_aprovacao", "aguardando_aprovacao_cliente"]');
    expect(labelSource).toContain("approvedArtPreviewUrl");
    expect(labelSource).toContain("loadArtworkThumbnail");
    expect(labelSource).toContain("const scale = Math.min(canvasWidth / image.naturalWidth, canvasHeight / image.naturalHeight);");
    expect(labelSource).toContain("const drawWidth = image.naturalWidth * scale;");
    expect(labelSource).not.toContain("const sourceSide = Math.min(image.naturalWidth, image.naturalHeight);");
    expect(labelSource).toContain('pdf.addImage(artworkThumbnail, "PNG"');
    expect(labelSource).toContain('if (item.paymentStatus === "pago") return "Pago"');
    expect(labelSource).toContain("Pagamento: ${paymentLabel(item)}");
    expect(labelSource).toContain("Entrega: ${deliveryLabel(item)}");
    expect(labelSource).toContain("const labelRows = [");
    expect(labelSource).toContain("const checklist = [\"CONFERIDO\", \"PRONTO P/ RETIRADA\", \"DESPACHADO\", \"ENTREGUE\"];");
    expect(labelSource).not.toContain("pdf.line(tableLeft, tableBottom, tableRight, tableBottom);");
    expect(labelSource).toContain('pdf.addImage(qrCode, "PNG", 55.8, 11.4, 16.8, 16.8);');
    expect(labelSource).toContain('pdf.rect(74.5, y - 1.55, 2.3, 2.3);');
    expect(labelSource).toContain('pdf.text(label, 78.2, y);');
    expect(labelSource).toContain("pdf.line(tableRight, tableTop, tableRight, 48.5);");
    expect(labelSource).toContain("await addThermalLabelPage(pdf, item, trackingUrl, false, 0);");
  });

  it("filtra a fila de expedição pelo estágio do OrderItem, não pelo pedido inteiro", () => {
    const routerSource = projectFile("server/expeditionRouter.ts");
    const productionScreenSource = projectFile("client/src/pages/admin/AdminStatusProducao.tsx");

    expect(routerSource).toContain('inArray(orderItems.preProductionStatus, ["acabamento_finalizado", "pronto_retirada", "pronto_entrega"])');
    expect(routerSource).toContain('preProductionStatus: orderItems.preProductionStatus');
    expect(routerSource).toContain('!READY_FOR_EXPEDITION_STATUSES.includes(item.preProductionStatus as typeof READY_FOR_EXPEDITION_STATUSES[number])');
    expect(productionScreenSource).toContain("itemsReadyForExpedition.length > 0");
    expect(productionScreenSource).toContain("expeditionItemsByOrderId");
    expect(productionScreenSource).toContain("visibleExpeditionItems");
  });

  it("preserva Acabamento Finalizado até a confirmação da expedição", () => {
    const productionRouterSource = projectFile("server/routers.ts");
    expect(productionRouterSource).toContain("itens disponíveis para expedição e etiqueta QR Code");
    expect(productionRouterSource).toContain('status: "aguardando_expedicao"');
    expect(productionRouterSource).not.toContain("const finalStatus = isPickup ?");
  });

  it("permite selecionar itens e compilar um único PDF térmico de etiquetas", () => {
    const routerSource = projectFile("server/expeditionRouter.ts");
    const labelSource = projectFile("client/src/lib/expeditionLabel.ts");
    const productionScreenSource = projectFile("client/src/pages/admin/AdminStatusProducao.tsx");
    const bulkButtonSource = projectFile("client/src/components/expedition/BulkThermalLabelsButton.tsx");

    expect(routerSource).toContain("markLabelsPrinted");
    expect(routerSource).toContain("orderItemIds: z.array");
    expect(labelSource).toContain("openConsolidatedThermalLabelsPdf");
    expect(labelSource).toContain('pdf.addPage([100, 50], "landscape")');
    expect(productionScreenSource).toContain("select-all-production-labels");
    expect(productionScreenSource).toContain("selectedExpeditionItemIds");
    expect(bulkButtonSource).toContain("Imprimir Etiquetas Selecionadas");
    expect(bulkButtonSource).toContain("markLabelsPrinted");
  });

  it("controla a etiqueta impressa e separa a fila pendente da reimpressão", () => {
    const schemaSource = projectFile("drizzle/schema.ts");
    const routerSource = projectFile("server/expeditionRouter.ts");
    const productionScreenSource = projectFile("client/src/pages/admin/AdminStatusProducao.tsx");
    const singleButtonSource = projectFile("client/src/components/expedition/ThermalLabelButton.tsx");
    const bulkButtonSource = projectFile("client/src/components/expedition/BulkThermalLabelsButton.tsx");

    expect(schemaSource).toContain('etiquetaImpressa: boolean("etiqueta_impressa").default(false).notNull()');
    expect(routerSource).toContain("etiquetaImpressa: orderItemExpeditions.etiquetaImpressa");
    expect(routerSource).toContain("etiquetaImpressa: true");
    expect(productionScreenSource).toContain('useState<"pending" | "printed">("pending")');
    expect(productionScreenSource).toContain("Pendentes de Etiqueta");
    expect(productionScreenSource).toContain("Já Impressos");
    expect(productionScreenSource).toContain("visibleExpeditionItems");
    expect(singleButtonSource).toContain("await markLabelPrinted.mutateAsync");
    expect(singleButtonSource).toContain("Reimprimir Etiqueta");
    expect(bulkButtonSource).toContain("await markLabelsPrinted.mutateAsync");
    expect(bulkButtonSource).toContain("Reimprimir Etiquetas Selecionadas");
  });

  it("mantém o PIN mobile em configurações globais e oferece uma tela administrativa dedicada", () => {
    const schemaSource = projectFile("drizzle/schema.ts");
    const migrationSource = projectFile("drizzle/0089_expedition_operator_security.sql");
    const securitySource = projectFile("server/expeditionSecurity.ts");
    const routerSource = projectFile("server/expeditionRouter.ts");
    const pageSource = projectFile("client/src/pages/admin/ExpeditionInternalSettings.tsx");
    const appSource = projectFile("client/src/App.tsx");
    const layoutSource = projectFile("client/src/components/AdminLayout.tsx");

    expect(schemaSource).toContain('expeditionQrExpirationDays: int("expeditionQrExpirationDays").default(30).notNull()');
    expect(schemaSource).toContain('expeditionPinHash: varchar("expeditionPinHash", { length: 255 })');
    expect(schemaSource).toContain("expeditionAuditLogs");
    expect(migrationSource).toContain("expeditionQrExpirationDays");
    expect(securitySource).toContain("getExpeditionSecuritySettings");
    expect(securitySource).toContain("isExpeditionTokenExpired");
    expect(routerSource).toContain("getMobileSettings");
    expect(routerSource).toContain("updateMobileSettings");
    expect(routerSource).toContain("listMobileOperators");
    expect(routerSource).toContain("updateMobileOperator");
    expect(routerSource).toContain("listAuditLogs");
    expect(routerSource).toContain("PIN validado e QR Code acessado");
    expect(routerSource).toContain("Apenas administradores podem alterar a segurança da expedição.");
    expect(pageSource).toContain("Gerenciamento da Expedição Mobile");
    expect(pageSource).toContain("Operadores do aplicativo mobile");
    expect(pageSource).toContain("Salvar Alterações");
    expect(appSource).toContain('path="/admin/logistica/expedicao-interna"');
    expect(layoutSource).toContain('label: "Expedição Interna"');
    expect(pageSource).toContain("Tempo de Expiração do QR Code (em dias)");
    expect(pageSource).toContain("Operadores do aplicativo mobile");
    expect(pageSource).toContain("Histórico de auditoria da expedição");
  });
});
