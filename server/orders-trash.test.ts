import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { reviveSnapshotRow } from "./ordersTrashRouter";

const routerPath = resolve(process.cwd(), "server/ordersTrashRouter.ts");
const pagePath = resolve(process.cwd(), "client/src/pages/admin/AdminOrders.tsx");
const deletedOrdersPagePath = resolve(process.cwd(), "client/src/pages/admin/AdminDeletedOrders.tsx");
const schemaPath = resolve(process.cwd(), "drizzle/schema.ts");
const financialRecordsMigrationPath = resolve(process.cwd(), "drizzle/0077_ensure_financial_records.sql");

describe("lixeira de Todos os Pedidos", () => {
  it("restaura a lixeira reversível e protege a exclusão definitiva por sessão administrativa", () => {
    const source = readFileSync(routerPath, "utf8");
    const schema = readFileSync(schemaPath, "utf8");

    expect(schema).toContain('mysqlTable("deletedOrders"');
    expect(schema).toContain('mysqlTable("deletedOrderAudits"');
    expect(source).toContain("function requireAdmin(ctx: any)");
    expect(source).toContain('adminUser.role === "admin" || adminUser.role === "superadmin"');
    expect(source).toContain('adminUser.accountScope === "administrator"');
    expect(source).not.toContain("bcrypt.compare(input.pin, operator.pinHash)");
    expect(source).not.toContain('pin: z.string().regex(/^\\d{4}$/');
    expect(source).toContain("moveToTrash: adminOrManusAuthProcedure");
    expect(source).toContain("restore: adminOrManusAuthProcedure");
    expect(source).toContain("permanentlyDelete: adminOrManusAuthProcedure");
    expect(source).toContain("deleteOrder: adminOrManusAuthProcedure");
    expect(source).toContain("listAudits: adminOrManusAuthProcedure");
    expect(source).toContain("deletedOrderAudits");
    expect(source).toContain('action: "delete_order_cascade"');
    expect(source).toContain('action: "move_order_to_trash"');
    expect(source).toContain('action: "restore_order_from_trash"');
    expect(source).toContain('action: "permanently_delete_order_from_trash"');
  });

  it("reexibe no painel a lixeira reversível e preserva a exclusão definitiva por sessão", () => {
    const source = readFileSync(pagePath, "utf8");

    expect(source).toContain("Lixeira de Todos os Pedidos");
    expect(source).toContain("const canManageTrash = Boolean(adminUser);");
    expect(source).toContain('const canPermanentlyDelete = Boolean(adminUser && (adminUser.role === "admin" || adminUser.role === "superadmin")');
    expect(source).toContain("Por que você está excluindo este pedido?");
    expect(source).toContain("Confirmar restauração");
    expect(source).toContain("Excluir pedido permanentemente?");
    expect(source).toContain("ordersTrash.deleteOrder.useMutation");
    expect(source).toContain("Por que você está excluindo este pedido?");
    expect(source).toContain("todos os seus itens, pagamentos, arquivos");
    expect(source).toContain("ordersTrash.permanentlyDelete.useMutation");
    expect(source).toContain("Confirmar exclusão definitiva");
    expect(source).not.toContain("permanentDeletePin");
  });

  it("oculta da lista ativa pedidos presentes na lixeira ou em auditoria ainda não restaurada", () => {
    const source = readFileSync(resolve(process.cwd(), "server/routers.ts"), "utf8");

    expect(source).toContain("deletedOrderAudits: deletedOrderAuditsTable");
    expect(source).toContain("where(isNull(deletedOrderAuditsTable.restoredAt))");
    expect(source).toContain("const hiddenOrderIds = Array.from(new Set([");
    expect(source).toContain("...deletedRows.map((row) => row.orderId)");
    expect(source).toContain("...deletedAuditRows.map((row) => row.orderId)");
    expect(source).toContain("NOT IN (${sql.join(hiddenOrderIds.map");
  });

  it("não exibe auditorias já apagadas e trata uma segunda exclusão como sucesso idempotente", () => {
    const source = readFileSync(routerPath, "utf8");

    expect(source).toContain("conditions.push(isNull(deletedOrderAudits.permanentlyDeletedAt));");
    expect(source).toContain("if (audit.permanentlyDeletedAt) {");
    expect(source).toContain("return { success: true, alreadyDeleted: true, orderNumber: audit.orderNumber };");
    expect(source).not.toContain('message: "Este registro já foi apagado definitivamente."');
  });

  it("remove dependências de produção com segurança quando o armazenamento legado não está disponível", () => {
    const source = readFileSync(routerPath, "utf8");
    const cleanupStart = source.indexOf("async function deleteProductionDependenciesForOrder");
    const cleanupEnd = source.indexOf("async function permanentlyDeleteOrder", cleanupStart);
    const cleanupSource = source.slice(cleanupStart, cleanupEnd);

    expect(source).toContain("function isUnavailableProductionStorage(error: unknown)");
    expect(source).toContain('candidate?.code === "ER_NO_SUCH_TABLE"');
    expect(cleanupSource).toContain("productionStatusHistory");
    expect(cleanupSource).toContain("inArray(productionStatusHistory.productionJobId, productionJobIds)");
    expect(cleanupSource.indexOf("db.delete(productionStatusHistory)")).toBeLessThan(cleanupSource.indexOf("db.delete(productionJobs)"));
    expect(source).toContain("await deleteProductionDependenciesForOrder(db, orderId);");
  });

  it("remove os registros que alimentam todos os subitens financeiros antes do pedido", () => {
    const source = readFileSync(routerPath, "utf8");
    const schema = readFileSync(schemaPath, "utf8");
    const migration = readFileSync(financialRecordsMigrationPath, "utf8");
    const helperStart = source.indexOf("async function deleteFinancialDependenciesForOrder");
    const helperEnd = source.indexOf("async function permanentlyDeleteOrder", helperStart);
    const helperSource = source.slice(helperStart, helperEnd);

    expect(schema).toContain('mysqlTable("financialRecords"');
    expect(migration).toContain("CREATE TABLE IF NOT EXISTS `financialRecords`");
    expect(helperSource).toContain("financialRecords.orderId");
    expect(helperSource).toContain("financeiroNotificacoes");
    expect(helperSource).toContain("cashFlowEntries");
    expect(helperSource).toContain("paymentReceipts");
    expect(helperSource).toContain("deletedReceivedAccounts");
    expect(helperSource.indexOf("db.delete(financeiroNotificacoes)")).toBeLessThan(helperSource.indexOf("db.delete(financeiro)"));
    expect(source).toContain("await deleteFinancialDependenciesForOrder(db, orderId);");
    expect(source.indexOf("await deleteFinancialDependenciesForOrder(db, orderId);")).toBeLessThan(source.indexOf("await db.delete(orders).where(eq(orders.id, orderId));"));
  });

  it("remove o estorno cancelado e sua saída vinculada no fluxo de caixa", () => {
    const source = readFileSync(routerPath, "utf8");
    const schema = readFileSync(schemaPath, "utf8");
    const helperStart = source.indexOf("async function deleteFinancialDependenciesForOrder");
    const helperEnd = source.indexOf("async function unlinkQuotationForOrder", helperStart);
    const helperSource = source.slice(helperStart, helperEnd);

    expect(schema).toContain('mysqlTable("orderRefundAudits"');
    expect(source).toContain("orderRefundAudits");
    expect(source).toContain('cashFlowEntries.referenceType, "pedido_estorno"');
    expect(helperSource).toContain("db.delete(orderRefundAudits)");
    expect(source).toContain("orderRefundAudits: refundAuditRows");
    expect(source).toContain("snapshot.orderRefundAudits");
  });

  it("remove pagamentos de comissão e a comissão antes do pedido vinculado", () => {
    const source = readFileSync(routerPath, "utf8");
    const schema = readFileSync(schemaPath, "utf8");
    const cleanupStart = source.indexOf("async function permanentlyDeleteOrder");
    const cleanupEnd = source.indexOf("function requireAdmin", cleanupStart);
    const cleanupSource = source.slice(cleanupStart, cleanupEnd);

    expect(schema).toContain('orderId: int("orderId").notNull().unique().references(() => orders.id, { onDelete: "restrict" })');
    expect(cleanupSource).toContain("sellerCommissionPayments.commissionId");
    expect(cleanupSource).toContain("sellerCommissions.orderId");
    expect(cleanupSource.indexOf("db.delete(sellerCommissionPayments)")).toBeLessThan(cleanupSource.indexOf("db.delete(sellerCommissions)"));
    expect(cleanupSource.indexOf("db.delete(sellerCommissions)")).toBeLessThan(cleanupSource.indexOf("db.delete(orders).where(eq(orders.id, orderId));"));
  });

  it("guarda um snapshot completo e restaura o pedido com seus dados vinculados", () => {
    const source = readFileSync(routerPath, "utf8");
    const schema = readFileSync(schemaPath, "utf8");

    expect(schema).toContain('snapshotJson: longtext("snapshotJson")');
    expect(schema).toContain('restoredAt: bigint("restoredAt"');
    expect(schema).toContain('restoredByAdminName: varchar("restoredByAdminName"');
    expect(source).toContain("type OrderSnapshot");
    expect(source).toContain("buildOrderSnapshot");
    expect(source).toContain("reviveSnapshotRow");
    expect(source).toContain("new Date(value as string)");
    expect(source).toContain("conversão não pode depender do nome");
    expect(source).toContain("(?:\\.\\d{1,6})?Z$");
    expect(source).toContain("snapshotJson: JSON.stringify(snapshot)");
    expect(source).toContain("restoreAudit: adminOrManusAuthProcedure");
    expect(source).toContain("restoreOrderSnapshot(tx, snapshot)");
    expect(source).toContain('action: "restore_deleted_order"');
  });

  it("reidrata timestamps ISO mesmo em campos legados como criadoEm", () => {
    const row = reviveSnapshotRow({
      createdAt: "2026-10-06T08:30:33.000Z",
      criadoEm: "2026-10-06T08:30:33.000Z",
      dataPagamento: 1791275433002,
      notes: "2026-10-06T08:30:33.000Z",
    });

    expect(row.createdAt).toBeInstanceOf(Date);
    expect(row.criadoEm).toBeInstanceOf(Date);
    expect(row.dataPagamento).toBe(1791275433002);
    expect(row.notes).toBeInstanceOf(Date);
  });

  it("oferece filtros server-side e ações de exportação na nova tela", () => {
    const source = readFileSync(routerPath, "utf8");
    const page = readFileSync(deletedOrdersPagePath, "utf8");

    expect(source).toContain("dateFrom: z.string()");
    expect(source).toContain("dateTo: z.string()");
    expect(source).toContain("like(deletedOrderAudits.orderNumber");
    expect(source).toContain("administratorRows");
    expect(page).toContain("Buscar por ID do Pedido");
    expect(page).toContain("Administrador responsável");
    expect(page).toContain('type="date"');
    expect(page).toContain("Exportar CSV");
    expect(page).toContain("Exportar PDF");
    expect(page).toContain("trpc.ordersTrash.restoreAudit.useMutation");
    expect(page).toContain("Restaurar");
  });
});
