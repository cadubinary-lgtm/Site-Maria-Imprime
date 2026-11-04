import type { ReactNode } from "react";
import { ChevronDown, ChevronUp, Package } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";

export const SENT_PRODUCTION_STATUSES = [
  "em_producao",
  "impresso",
  "acabamento_finalizado",
  "pronto_entrega",
  "pronto_retirada",
  "saiu_entrega",
  "em_transporte",
  "entregue",
] as const;

export function isItemSentToProduction(status?: string | null): boolean {
  return SENT_PRODUCTION_STATUSES.includes(status as (typeof SENT_PRODUCTION_STATUSES)[number]);
}

export function getWorkflowItemStatus(item: any, orderStatus?: string | null): string {
  const correctionAction = String(item?.correctionAction ?? "");
  if (correctionAction === "rework" || item?.preProductionStatus === "refazendo_material") {
    return "refazendo_material";
  }
  const expeditionStatus = String(item?.expeditionStatus ?? "");
  if (["pronto_retirada", "em_transporte", "entregue"].includes(expeditionStatus)) {
    return expeditionStatus;
  }
  if (["aguardando_pagamento", "pagamento_aprovado", "pagamento_retirada"].includes(orderStatus ?? "")) {
    return "aguardando_liberacao_comercial";
  }
  if (["pronto_entrega", "pronto_retirada", "saiu_entrega", "em_transporte", "entregue"].includes(orderStatus ?? "")) {
    return orderStatus as string;
  }
  return ["impresso", "acabamento_finalizado"].includes(item?.preProductionStatus)
    ? "em_producao"
    : (item?.preProductionStatus ?? "liberado_analise");
}

export function getInitiallyCollapsedItemIds(items: any[] = []): Set<number> {
  return new Set(
    items
      .filter((item) => isItemSentToProduction(item?.preProductionStatus))
      .map((item) => Number(item.id))
      .filter((id) => Number.isFinite(id)),
  );
}

export function getInitiallyCollapsedItemIndexes(items: any[] = []): Set<number> {
  return new Set(
    items
      .map((item, index) => isItemSentToProduction(item?.preProductionStatus) ? index : -1)
      .filter((index) => index >= 0),
  );
}

type OrderItemWorkflowCardProps = {
  item: any;
  itemIndex?: number;
  totalItems?: number;
  statusLabel: string;
  statusClassName: string;
  isExpanded: boolean;
  onToggle: () => void;
  trailing?: ReactNode;
  children: ReactNode;
};

/**
 * Shell único para itens em Pré-impressão e no detalhe aberto por Todos os Pedidos.
 * O cabeçalho, status, seta e comportamento de recolhimento não podem divergir
 * entre os dois caminhos administrativos.
 */
export function OrderItemWorkflowCard({
  item,
  itemIndex,
  totalItems,
  statusLabel,
  statusClassName,
  isExpanded,
  onToggle,
  trailing,
  children,
}: OrderItemWorkflowCardProps) {
  const { data: itemLogs = [] } = trpc.checkout.getOrderItemLogs.useQuery(
    { orderItemId: Number(item?.id) },
    {
      enabled: Number.isFinite(Number(item?.id)) && Number(item?.id) > 0,
      staleTime: 5_000,
      refetchInterval: 5_000,
      refetchOnWindowFocus: true,
    },
  );
  const productionLog = [...(itemLogs as any[])]
    .reverse()
    .find((log) => String(log.action ?? "").toLowerCase().includes("iniciou produção"));

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        className="flex w-full flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-3 text-left"
        onClick={onToggle}
        aria-expanded={isExpanded}
        aria-label={`${isExpanded ? "Recolher" : "Expandir"} item ${item?.productName || item?.name || "do pedido"}`}
      >
        <div className="flex items-center gap-2">
          <Package className="h-4 w-4 text-slate-400" />
          {itemIndex && totalItems ? (
            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Item {itemIndex}/{totalItems}</span>
          ) : null}
          <span className="font-semibold text-slate-900">{item?.productName || item?.name || "Item do pedido"}</span>
          <span className="text-xs text-slate-500">Qtd: {item?.quantity ?? 1}</span>
        </div>
        <div className="flex items-center gap-2">
          {trailing}
          <Badge className={`border text-[10px] ${statusClassName}`}>{statusLabel}</Badge>
          {isExpanded ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
        </div>
      </button>
      {productionLog && (
        <div className="border-b border-slate-100 bg-emerald-50/60 px-4 py-2 text-xs text-emerald-800" data-testid="production-send-audit">
          <span className="font-semibold">Enviado para produção por:</span>{" "}
          {productionLog.operatorName || "Operador"}{" · "}
          {productionLog.createdAt ? new Date(Number(productionLog.createdAt)).toLocaleString("pt-BR") : "Data não informada"}
        </div>
      )}
      {isExpanded && children}
    </div>
  );
}
