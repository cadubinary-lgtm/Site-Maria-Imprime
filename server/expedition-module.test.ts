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
    expect(routerSource).toContain("verifyTrackingPin");
    expect(routerSource).toContain("isValidExpeditionToken");
    expect(routerSource).toContain("isValidExpeditionPin");
    expect(routerSource).toContain("Este QR Code não está mais ativo porque o pedido já foi entregue ou cancelado.");
    expect(securitySource).toContain("EXPEDITION_MOBILE_PIN");
    expect(securitySource).toContain("createHmac");
    expect(trackingSource).toContain("Digite o PIN do operador");
    expect(trackingSource).toContain("isBlocked");
    expect(labelSource).toContain("trackingUrl");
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
    expect(productionScreenSource).toContain("select-all-expedition-labels");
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
    const migrationSource = projectFile("drizzle/0088_add_expedition_mobile_pin.sql");
    const securitySource = projectFile("server/expeditionSecurity.ts");
    const routerSource = projectFile("server/expeditionRouter.ts");
    const pageSource = projectFile("client/src/pages/admin/ExpeditionInternalSettings.tsx");
    const appSource = projectFile("client/src/App.tsx");
    const layoutSource = projectFile("client/src/components/AdminLayout.tsx");

    expect(schemaSource).toContain('expeditionMobilePin: varchar("expeditionMobilePin", { length: 4 }).default("1234")');
    expect(migrationSource).toContain("ADD COLUMN `expeditionMobilePin` varchar(4) DEFAULT '1234'");
    expect(securitySource).toContain("getExpeditionMobilePin");
    expect(securitySource).toContain("storeSettings.expeditionMobilePin");
    expect(routerSource).toContain("getMobileSettings");
    expect(routerSource).toContain("updateMobileSettings");
    expect(routerSource).toContain("Apenas administradores podem alterar a segurança da expedição.");
    expect(pageSource).toContain("Gerenciamento da Expedição Mobile");
    expect(pageSource).toContain("PIN de Acesso dos Operadores");
    expect(pageSource).toContain("Salvar Alterações");
    expect(appSource).toContain('path="/admin/logistica/expedicao-interna"');
    expect(layoutSource).toContain('label: "Expedição Interna"');
  });
});
