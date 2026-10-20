export type ProductionDashboardFilterOrder = {
  orderNumber: string;
  status?: string | null;
  createdAt: Date | string | number;
  totalPrice: number | string;
  prepressItems?: Array<{ preProductionStatus?: string | null }>;
};

export type ProductionDashboardSort = "newest" | "oldest" | "highest_value";

function toTimestamp(value: ProductionDashboardFilterOrder["createdAt"]) {
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function matchesStatus(order: ProductionDashboardFilterOrder, status: string) {
  if (status === "all" || order.status === status) return true;
  // Um pedido pode ter itens em produção enquanto outro item ainda está em análise.
  // Nesse caso, o filtro deve respeitar o estágio operacional do item, não o status macro.
  return Boolean(order.prepressItems?.some((item) => item.preProductionStatus === status || (status === "pendente" && item.preProductionStatus === "em_producao")));
}

export function filterAndSortProductionOrders<T extends ProductionDashboardFilterOrder>(
  orders: T[],
  { query, status, sort, from, to }: { query: string; status: string; sort: ProductionDashboardSort; from?: Date; to?: Date }
) {
  const normalizedQuery = query.trim().toLowerCase();
  const result = orders.filter((order) => {
    const matchesQuery = !normalizedQuery || order.orderNumber.toLowerCase().includes(normalizedQuery);
    const matchesStatus = matchesStatusForOrder(order, status);
    const createdAt = toTimestamp(order.createdAt);
    const matchesFrom = !from || createdAt >= from.getTime();
    const matchesTo = !to || createdAt <= to.getTime();
    return matchesQuery && matchesStatus && matchesFrom && matchesTo;
  });

  return result.sort((a, b) => {
    if (sort === "highest_value") return Number(b.totalPrice) - Number(a.totalPrice);
    const direction = sort === "oldest" ? 1 : -1;
    return (toTimestamp(a.createdAt) - toTimestamp(b.createdAt)) * direction;
  });
}

function matchesStatusForOrder(order: ProductionDashboardFilterOrder, status: string) {
  return matchesStatus(order, status);
}
