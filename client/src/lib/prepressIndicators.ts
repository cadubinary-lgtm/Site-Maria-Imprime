import { isNewOrderStatus } from "./newOrderStatus";

export type PrepressOrder = {
  status?: string | null;
  paymentStatus?: string | null;
  preProductionStatus?: string | null;
  hasNewArtReceived?: boolean;
  hasApprovedItem?: boolean;
  prepressItems?: Array<{ preProductionStatus?: string | null }>;
};

export function isActivePrepressOrder(order: PrepressOrder) {
  const operationallyReleased = ["analisando", "com_problemas", "em_producao"].includes(order.status ?? "");
  const completed = ["pronto_entrega", "pronto_retirada", "entregue", "cancelado"].includes(order.status ?? "");
  return (order.paymentStatus === "pago" || operationallyReleased) && !completed;
}

export function getEffectivePrepressStatus(order: PrepressOrder) {
  if (order.hasNewArtReceived) return "nova_arte_reenviada";
  if (isNewOrderStatus(order.status)) return "aguardando_liberacao_comercial";
  if ((order.prepressItems ?? []).some((item) => ["liberado_analise", "ajustar_arte", "com_problemas"].includes(item.preProductionStatus ?? ""))) return "liberado_analise";
  if (order.hasApprovedItem) return "arte_final_aprovada";
  if (order.status === "em_producao") return "em_producao";
  if (order.status === "analisando" && order.preProductionStatus === "aguardando_liberacao_comercial") return "liberado_analise";
  return order.preProductionStatus || "liberado_analise";
}

export function hasPrepressItemInStatus(order: PrepressOrder, status: string) {
  return (order.prepressItems ?? []).some((item) => item.preProductionStatus === status);
}

export function getPrepressIndicators(orders: PrepressOrder[]) {
  const active = orders.filter(isActivePrepressOrder);
  const count = (predicate: (order: PrepressOrder) => boolean) => active.filter(predicate).length;
  return {
    aguardandoLiberacaoComercial: count((order) => getEffectivePrepressStatus(order) === "aguardando_liberacao_comercial"),
    liberadoParaAnalise: count((order) => hasPrepressItemInStatus(order, "liberado_analise") || getEffectivePrepressStatus(order) === "liberado_analise"),
    novaArteRecebida: count((order) => hasPrepressItemInStatus(order, "nova_arte_reenviada") || getEffectivePrepressStatus(order) === "nova_arte_reenviada"),
    arteFinalAprovada: count((order) => hasPrepressItemInStatus(order, "arte_final_aprovada") || getEffectivePrepressStatus(order) === "arte_final_aprovada"),
  };
}
