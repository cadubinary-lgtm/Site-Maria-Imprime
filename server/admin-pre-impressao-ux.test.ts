import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(resolve(import.meta.dirname, "../client/src/pages/admin/AdminPreImpressao.tsx"), "utf8");
const indicatorsSource = readFileSync(resolve(import.meta.dirname, "../client/src/lib/prepressIndicators.ts"), "utf8");

describe("painel administrativo de pré-impressão", () => {
  it("padroniza controles e carregamentos na identidade rosa", () => {
    expect(source).toContain("bg-pink-600 text-white");
    expect(source).toContain("text-pink-600");
    expect(source).not.toContain("bg-orange-500 text-white");
  });

  it("expõe busca, filtros e contagem com estados acessíveis", () => {
    expect(source).toContain('htmlFor="prepress-search"');
    expect(source).toContain('aria-pressed={filterStatus === status}');
    expect(source).toContain('aria-label="Filtros da pré-impressão"');
    expect(source).toContain('aria-label={`Filtrar por ${status === "todos" ? "todos os pedidos" : PRE_PRODUCTION_STATUS[status]?.label ?? status}`');
    expect(source).toContain('aria-live="polite"');
    expect(source).toContain('aria-label="Carregando pedidos da pré-impressão"');
  });

  it("distingue a fila comercial da fila liberada para análise", () => {
    expect(source).toContain('aguardando_liberacao_comercial: { label: "Aguardando Liberação"');
    expect(source).toContain('liberado_analise: { label: "Analisando"');
    expect(source).toContain('label: "Aguardando Liberação"');
    expect(source).toContain("prepressIndicators.aguardandoLiberacaoComercial");
    expect(source).toContain('label: "Analisando"');
    expect(source).toContain('aria-label={`Ver detalhes operacionais do pedido ${order.orderNumber}`}');
    expect(source).toContain('aria-busy={deleteHistoryMutation.isPending}');
  });

  it("destaca e filtra as artes reenviadas pelo cliente", () => {
    expect(source).toContain('nova_arte_reenviada: { label: "Nova Arte Recebida"');
    expect(indicatorsSource).toContain('if (order.hasNewArtReceived) return "nova_arte_reenviada";');
    expect(source).toContain('getEffectivePrepressStatus(order) === "nova_arte_reenviada"');
    expect(source).toContain('"nova_arte_reenviada", "em_revisao", "arte_final_aprovada"');
    expect(source).toContain("Nova arte recebida para revisão");
    expect(source).toContain("Revisar arte");
  });

  it("permite marcar a nova arte como Em revisão diretamente no card", () => {
    const routerSource = readFileSync(resolve(import.meta.dirname, "../server/routers.ts"), "utf8");
    expect(routerSource).toContain('"nova_arte_reenviada", "em_revisao", "em_producao"');
    expect(source).toContain('preProductionStatus: "em_revisao"');
    expect(source).toContain("Marcar em revisão");
    expect(source).toContain("markInReviewMutation.isPending");
    expect(source).toContain("artReviewItems");
    expect(source).toContain("utils.checkout.getOrderById.invalidate({ id: result.orderId })");
    expect(source).toContain("orderId: order.orderId ?? order.id");
    expect(indicatorsSource).toContain('if (order.hasArtInReview) return "em_revisao";');
  });

  it("organiza indicadores e oferece uma forma explícita de limpar filtros", () => {
    expect(source).toContain('aria-label="Indicadores da pré-impressão"');
    expect(source).toContain('section className="grid grid-cols-1 gap-3 sm:grid-cols-3"');
    expect(source).toContain("const clearFilters = () => {");
    expect(source).toContain("Limpar filtros");
  });

  it("substitui o total genérico pela mesma fila aguardando liberação do Dashboard de Produção", () => {
    expect(source).toContain('import { getProductionDashboardOverview } from "@/lib/production-dashboard";');
    expect(source).toContain("const productionDashboardOverview = useMemo(");
    expect(source).toContain("getProductionDashboardOverview(allOrders as any[])");
    expect(source).toContain("awaitingRelease: prepressIndicators.aguardandoLiberacaoComercial");
    expect(source).toContain('label="Aguardando Liberação"');
    expect(source).toContain('description="Aguardando encaminhamento"');
    expect(source).not.toContain('label="Pedidos ativos"');
  });

  it("classifica pedidos em produção somente como Arte Final Aprovada", () => {
    expect(indicatorsSource).toContain('export function getEffectivePrepressStatus(order: PrepressOrder)');
    expect(indicatorsSource).toContain('if (isNewOrderStatus(order.status)) return "aguardando_liberacao_comercial";');
    expect(indicatorsSource).toContain('order.status === "analisando" && order.preProductionStatus === "aguardando_liberacao_comercial"');
    expect(source).toContain('const currentPreStatus = getEffectivePrepressStatus(order);');
    expect(indicatorsSource).toContain('["pronto_entrega", "pronto_retirada", "entregue", "cancelado"]');
  });

  it("resume os três estágios atuais de produção com atalhos para a fila operacional", () => {
    expect(source).toContain("const PRODUCTION_DASHBOARD_STAGES = [");
    expect(source).toContain('label: "Pendente"');
    expect(source).toContain('label: "Impresso"');
    expect(source).toContain('label: "Acabamento Finalizado"');
    expect(source).toContain('href: "/admin/status-producao?status=pendente"');
    expect(source).toContain('const stage = order.productionStatus === "pending" ? "pendente" : order.productionStatus || "pendente";');
    expect(source).toContain('aria-label="Status de produção"');
  });
});
