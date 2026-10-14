import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (file: string) => readFileSync(resolve(process.cwd(), file), "utf8");

describe("isolamento das filas de produção", () => {
  it("consulta Pré-Impressão com workflow próprio e bloqueia pedidos já enviados à fábrica", () => {
    const page = read("client/src/pages/admin/AdminPreImpressao.tsx");
    const router = read("server/routers.ts");
    const db = read("server/db.ts");

    expect(page).toContain('useQuery({ workflow: "prepress" }');
    expect(page).toContain("const prepressOrders = useMemo");
    expect(page).toContain('PREPRESS_ORDER_STATUSES.has(order.status)');
    expect(router).toContain('workflow: z.enum(["prepress", "production"]).optional()');
    expect(router).toContain("workflow_items.preProductionStatus IN");
    expect(db).toContain('options?.workflow === "prepress"');
    expect(db).toContain("orders.status} NOT IN ('em_producao'");
  });

  it("consulta Status de Produção somente com pedidos em produção", () => {
    const page = read("client/src/pages/admin/AdminStatusProducao.tsx");
    const router = read("server/routers.ts");
    const db = read("server/db.ts");

    expect(page).toContain('useQuery({ workflow: "production" }');
    expect(page).toContain("const productionOrders = useMemo");
    expect(page).toContain('order.status === PRODUCTION_ORDER_STATUS');
    expect(router).toContain('input?.workflow === "production"');
    expect(router).toContain('eq(ordersTable.status, "em_producao")');
    expect(db).toContain('options?.workflow === "production"');
    expect(db).toContain('eq(orders.status, "em_producao")');
  });
});
