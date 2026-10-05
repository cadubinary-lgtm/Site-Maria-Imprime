import { isNewOrderStatus } from "./newOrderStatus";

export type PrepressOrder = {
  status?: string | null;
  paymentStatus?: string | null;
  preProductionStatus?: string | null;
  hasNewArtReceived?: boolean;
  hasApprovedItem?: boolean;
};

export function isActivePrepressOrder(order: PrepressOrder) {
  const operationallyReleased = ["analisando", "com_problemas", "em_producao"].includes(order.status ?? "");
  const completed = ["pronto_entrega", "pronto_retirada", "entregue", "cancelado"].includes(order.status ?? "");
  return (order.paymentStatus === "pago" || operationallyReleased) && !completed;
}

export function getEffectivePrepressStatus(order: PrepressOrder) {
  if (order.hasNewArtReceived) return "nova_arte_reenviada";
  if (isNewOrderStatus(order.status)) return "aguardando_liberacao_comercial";
  if (order.hasApprovedItem) return "arte_final_aprovada";
  if (order.status === "em_producao") return "em_producao";
  if (order.status === "analisando" && order.preProductionStatus === "aguardando_liberacao_comercial") return "liberado_analise";
  return order.preProductionStatus || "liberado_analise";
}

export function getPrepressIndicators(orders: PrepressOrder[]) {
  const active = orders.filter(isActivePrepressOrder);
  const count = (predicate: (order: PrepressOrder) => boolean) => active.filter(predicate).length;
  return {
    aguardandoLiberacaoComercial: count((order) => getEffectivePrepressStatus(order) === "aguardando_liberacao_comercial"),
    liberadoParaAnalise: count((order) => getEffectivePrepressStatus(order) === "liberado_analise"),
    novaArteRecebida: count((order) => getEffectivePrepressStatus(order) === "nova_arte_reenviada"),
    arteFinalAprovada: count((order) => ["arte_final_aprovada", "em_producao"].includes(getEffectivePrepressStatus(order))),
  };
}
