import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("visão operacional dos detalhes da Linha de Produção", () => {
  it("mantém um modo productionOnly separado da visão comercial completa", () => {
    const source = read("client/src/pages/admin/AdminOrderDetail.tsx");
    expect(source).toContain("productionOnly?: boolean");
    expect(source).toContain("ProductionOrderFocusedView");
    expect(source).toContain("if (productionOnly || isProductionRole)");
    expect(source).toContain("Itens para operação");
    expect(source).toContain("Resumo financeiro");
  });

  it("preserva a ordem visual original dos painéis operacionais", () => {
    const source = read("client/src/pages/admin/AdminOrderDetail.tsx");
    const specs = source.indexOf("Especificações</p>");
    const clientFile = source.indexOf("Arquivo do Cliente</p>");
    const preview = source.indexOf("<ItemPreviewSection");
    const prepress = source.indexOf("<ItemProductionSection");
    expect(specs).toBeGreaterThan(-1);
    expect(clientFile).toBeGreaterThan(specs);
    expect(preview).toBeGreaterThan(clientFile);
    expect(prepress).toBeGreaterThan(preview);
  });

  it("marca os acessos da linha de produção com view=production", () => {
    for (const path of [
      "client/src/pages/admin/AdminPreImpressao.tsx",
      "client/src/pages/admin/AdminStatusProducao.tsx",
      "client/src/pages/erp/ProductionDashboard.tsx",
      "client/src/pages/admin/AdminKanban.tsx",
    ]) {
      expect(read(path), path).toContain("view=production");
    }
  });

  it("mantém versão e status na mesma linha e abre a miniatura por clique", () => {
    const source = read("client/src/pages/admin/AdminOrderDetail.tsx");
    expect(source).toContain("[...previews].reverse().map");
    expect(source).toContain("Versão {index + 1}");
    expect(source).toContain("flex flex-wrap items-center gap-1.5");
    expect(source).not.toContain("whitespace-nowrap overflow-x-auto");
    expect(source).toContain("aria-label={`Abrir prévia da arte versão");
    expect(source).toContain("onClick={() => onLightbox(p.imageUrl)}");
    expect(source).toContain("event.stopPropagation();");
    expect(source).not.toContain("text-blue-600\" />");
  });

  it("exibe e persiste as exigências completas no histórico", () => {
    const component = read("client/src/pages/admin/AdminOrderDetail.tsx");
    const router = read("server/routers.ts");
    expect(component).toContain("log.details");
    expect(component).toContain("logOrderItemCommunication");
    expect(component).toContain("Enviou exigência pelo WhatsApp");
    expect(router).toContain("details: details2");
    expect(router).toContain("logOrderItemCommunication: adminAnyProcedure");
  });

  it("mantém aprovação final acima da ação de correção", () => {
    const source = read("client/src/pages/admin/AdminOrderDetail.tsx");
    const approval = source.indexOf("checked={arteFinalAprovada}");
    const correction = source.indexOf("order-2 rounded-lg border border-gray-100 bg-gray-50");
    const communication = source.indexOf("order-3 space-y-2 mt-2");
    const history = source.indexOf("order-5 mt-3 pt-3 border-t border-gray-100");
    expect(approval).toBeGreaterThan(-1);
    expect(correction).toBeGreaterThan(-1);
    expect(communication).toBeGreaterThan(-1);
    expect(history).toBeGreaterThan(-1);
    expect(source).toContain("flex flex-col border-t border-gray-100 pt-3 space-y-2");
    expect(approval).not.toBe(correction);
    expect(source).toContain('className="flex items-center justify-between gap-3 border-t border-gray-100 pt-2"');
    expect(source).toContain('order-2 rounded-lg border border-gray-100 bg-gray-50 p-2.5 space-y-2 mt-2');
    expect(source).toContain('await handleWhatsAppContact();');
    expect(source).not.toContain('Enviar pelo WhatsApp');
    expect(source).toContain('className="order-5 mt-3 pt-3 border-t border-gray-100"');
    expect(source).toContain('>Pronto para produção</span>');
    expect(source).toContain(': "Enviar"}');
  });

  it("padroniza os controles visuais compartilhados de pré-impressão", () => {
    const source = read("client/src/pages/admin/AdminOrderDetail.tsx");
    expect(source).not.toContain("selectedCommunicationAction");
    expect(source).toContain("border-gray-300 bg-white px-2 text-[10px] text-gray-900 hover:bg-gray-100");
    expect(source).toContain("!bg-green-600 !text-white hover:!bg-green-700");
    expect(source).not.toContain("border-green-200 text-green-700");
    expect(source).not.toContain("bg-pink-600 hover:bg-pink-700 text-white");
  });

  it("mantém Enviar e Confirmar Produção em verde", () => {
    const source = read("client/src/pages/admin/AdminOrderDetail.tsx");
    expect(source).toContain("!bg-green-600 !text-white hover:!bg-green-700");
    expect(source.match(/Confirmar Produção/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it("mantém o envio compacto com seleção, arrastar e soltar e Ctrl V", () => {
    const source = read("client/src/pages/admin/AdminOrderDetail.tsx");
    expect(source).toContain("onDragOver");
    expect(source).toContain("onDrop={handleDrop}");
    expect(source).toContain("onPaste={handlePaste}");
    expect(source).toContain("Arraste, solte ou cole uma imagem (Ctrl + V)");
    expect(source).toContain("aria-label=\"Selecionar prévia da arte\"");
  });

  it("mantém a nomenclatura operacional e concentra a mensagem na caixa neutra", () => {
    const source = read("client/src/pages/admin/AdminOrderDetail.tsx");
    expect(source).toContain('label: "Analisando"');
    expect(source).toContain('label: "Ajuste Interno (Designer)"');
    expect(source).toContain('label: "Aguardando Reenvio do Cliente"');
    const templates = read("client/src/lib/whatsappTemplates.ts");
    expect(templates).toContain('name: "Baixa Resolução"');
    expect(templates).toContain('name: "Sangria Incorreta"');
    expect(templates).toContain('name: "Proporção Errada"');
    expect(templates).toContain("DELETED_WHATSAPP_TEMPLATES_KEY");
    expect(templates).toContain("export function deleteWhatsAppTemplate");
    expect(source).toContain("bg-gray-50");
    expect(source).toContain("value={whatsappMessage}");
    expect(source).not.toContain("Motivo do ajuste (atalhos rápidos):");
    expect(source).not.toContain("Descreva o problema para o cliente:");
    expect(source).toContain("await handleWhatsAppContact();");
  });

  it("exibe o rótulo explícito para finalizar o acabamento por item", () => {
    const source = read("client/src/pages/admin/AdminStatusProducao.tsx");
    expect(source).toContain('"Marcar item como Acabamento Finalizado"');
    expect(source).not.toContain('"Finalizar item"');
    expect(source).toContain('productionStatus: nextStatus');
  });

  it("desmembra a fila por estágio e oferece prévia aprovada ampliável", () => {
    const source = read("client/src/pages/admin/AdminStatusProducao.tsx");
    const router = read("server/routers.ts");
    const database = read("server/db.ts");
    expect(source).toContain("activeProductionStage");
    expect(source).toContain("visibleProductionItems");
    expect(source).toContain('approvedPreviewUrl');
    expect(source).toContain('approvedArtPreviewUrl');
    expect(source).toContain('setSelectedPreview');
    expect(source).toContain('DialogTitle>Prévia aprovada');
    expect(source).toContain('<OrderItemSpecs');
    expect(source).toContain('postPurchaseDisplay');
    expect(source).toContain('aria-label={`Especificações de ${selectedPreview.productName}`}');
    expect(source).toContain('grid grid-cols-1 gap-4 sm:grid-cols-2');
    expect(source).toContain('min-h-12 w-full min-w-0 max-w-full whitespace-normal');
    expect(source).toContain('getProductionPreviewUrl');
    expect(source).toContain('h-36 w-full overflow-hidden');
    expect(source).not.toContain('Status e ações');
    expect(source).not.toContain('Itens em produção');
    expect(source).not.toContain('Prévia aprovada · clique para ampliar');
    expect(router).toContain('orderArtPreviews');
    expect(router).toContain('approvedPreviewUrl');
    expect(router).toContain('approvedArtPreviewUrl');
    expect(router).toContain('inArray(orderArtPreviews.status, ["arte_final_aprovada", "arte_final_aprovada_pelo_cliente", "aprovada", "approved"])');
    expect(router).toContain('.orderBy(desc(orderArtPreviews.createdAt))');
    expect(database).toContain("orderArtPreviews");
    expect(database).toContain("approvedPreviewByItem");
    expect(database).toContain("approvedArtPreviewUrl");
    expect(database).toContain('inArray(orderArtPreviews.status, ["arte_final_aprovada", "arte_final_aprovada_pelo_cliente", "aprovada", "approved"])');
    expect(database).toContain(".orderBy(desc(orderArtPreviews.createdAt))");
  });

  it("ordena os cards de cada pedido por estágio operacional", () => {
    const source = read("client/src/pages/admin/AdminStatusProducao.tsx");
    expect(source).toContain("const PRODUCTION_STAGE_ORDER");
    expect(source).toContain("pendente: 1");
    expect(source).toContain("em_producao: 1");
    expect(source).toContain("impresso: 2");
    expect(source).toContain("acabamento_finalizado: 3");
    expect(source).toContain("visibleProductionItems");
    expect(source).toContain(".slice().sort");
  });

  it("mantém refações ativas fora da fila normal e identifica reimpressões", () => {
    const source = read("client/src/pages/admin/AdminStatusProducao.tsx");
    expect(source).toContain('const getCorrectionAction = (item: any) => String(item?.correctionAction ?? item?.correction_action ?? "").trim().toLowerCase();');
    expect(source).toContain('const isActiveReworkItem = (item: any) => getCorrectionAction(item) === "rework" || item?.preProductionStatus === "refazendo_material";');
    expect(source).toContain("!isActiveReworkItem(item)");
    expect(source).toContain('const isReprintItem = (item: any) => Boolean(item?.reprintRequired) || ["rework", "reworked", "refazer", "refazendo_material", "reimpresso", "reimpressao", "reimpressão"].includes(getCorrectionAction(item)) || item?.preProductionStatus === "refazendo_material";');
    expect(source).toContain("const shouldShowFallback = productionItems.length === 0");
    expect(source).toContain("&& ((order as any).prepressItems ?? []).length === 0");
    expect(source).toContain("(productionItems.length > 0 || shouldShowFallback)");
    expect(source).toContain(">Reimpressão</Badge>");
    expect(source).toContain('absolute left-2 top-2 z-10 rounded-md bg-pink-600');
    expect(source).toContain('<span className="absolute left-2 top-2 z-10 rounded-md bg-pink-600 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">Reimpressão</span>');
    expect(source).toContain("correction_action");
  });

  it("mantém o botão de acabamento dentro da largura do card", () => {
    const source = read("client/src/pages/admin/AdminStatusProducao.tsx");
    expect(source).toContain("w-full min-w-0 max-w-full whitespace-normal");
    expect(source).not.toContain("sm:w-auto sm:text-sm");
  });
});
