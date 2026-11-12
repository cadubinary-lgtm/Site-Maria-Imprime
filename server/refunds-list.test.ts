import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const router = readFileSync(resolve(process.cwd(), "server/routers-financeiro.ts"), "utf8");
const page = readFileSync(resolve(process.cwd(), "client/src/pages/admin/FinanceiroEstornos.tsx"), "utf8");
const dashboard = readFileSync(resolve(process.cwd(), "client/src/pages/admin/FinanceiroDashboard.tsx"), "utf8");
const layout = readFileSync(resolve(process.cwd(), "client/src/components/AdminLayout.tsx"), "utf8");
const app = readFileSync(resolve(process.cwd(), "client/src/App.tsx"), "utf8");
const routes = readFileSync(resolve(process.cwd(), "client/src/lib/financialRoutes.ts"), "utf8");

describe("Todos os Estornos", () => {
  it("expõe uma consulta financeira protegida com busca, método e período", () => {
    expect(router).toContain("getEstornos: adminOrManusAuthProcedure");
    expect(router).toContain("orderRefundAudits.refundMethod");
    expect(router).toContain("orderRefundAudits.transactionCode");
    expect(router).toContain("orderRefundAudits.createdAt");
    expect(router).toContain("totalAmount");
    expect(router).toContain("totalPages");
  });

  it("exibe tabela auditável com filtros, paginação e acesso ao pedido", () => {
    expect(page).toContain("Todos os Estornos");
    expect(page).toContain("trpc.financeiro.getEstornos.useQuery");
    expect(page).toContain("Buscar estornos");
    expect(page).toContain("Filtrar por forma de devolução");
    expect(page).toContain("Transação");
    expect(page).toContain("Registrado por");
    expect(page).toContain("/admin/pedidos/${item.orderId}");
  });

  it("exibe a lixeira somente para Superadmin e exige confirmação no servidor", () => {
    expect(router).toContain("deleteEstorno: adminOrManusAuthProcedure");
    expect(router).toContain("refundAuditId: z.number().int().positive()");
    expect(router).toContain("confirmation: z.literal(true)");
    expect(router).toContain('adminUser?.role !== "superadmin"');
    expect(router).toContain("delete_refund_audit");
    expect(router).toContain("orderRefundAudits");
    expect(page).toContain('const canDeleteRefund = adminUser?.role === "superadmin";');
    expect(page).toContain("Excluir estorno do");
    expect(page).toContain("Excluir registro de estorno?");
    expect(page).toContain("Confirmar exclusão");
    expect(page).toContain("confirmation: true");
    expect(page).toContain("toast.success(\"Estorno excluído\"");
  });

  it("mantém a navegação financeira disponível no menu e no dashboard", () => {
    expect(layout).toContain('label: "Todos os Estornos", href: "/admin/financeiro/estornos"');
    expect(dashboard).toContain('label: "Todos os Estornos"');
    expect(routes).toContain('estornos: "/admin/financeiro/estornos"');
    expect(app).toContain('component: FinanceiroEstornos');
    expect(app).toContain('path="/admin/financeiro/estornos"');
  });
});
