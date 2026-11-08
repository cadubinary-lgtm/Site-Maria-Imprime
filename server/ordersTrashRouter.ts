import { TRPCError } from "@trpc/server";
import { and, desc, eq, gte, lte, inArray, like, or, isNull } from "drizzle-orm";
import { z } from "zod";
import {
  automationLogs,
  cashFlowEntries,
  deletedReceivedAccounts,
  deletedOrders,
  deletedOrderAudits,
  deletedReceipts,
  emailHistory,
  expeditionAuditLogs,
  fileChecks,
  fileValidations,
  financeiro,
  financeiroNotificacoes,
  financialRecords,
  fiscalNotes,
  fiscalNoteItems,
  orderArtPreviews,
  orderItemAttributes,
  orderItemExpeditions,
  orderItemLogs,
  orderItemVariations,
  orderItems,
  orderPayments,
  orderRefundAudits,
  orders,
  orderStatusHistory,
  orderProductionStatusHistory,
  productionJobs,
  productionStatusHistory,
  paymentReceipts,
  sellerCommissionPayments,
  sellerCommissions,
  shipments,
  adminAccounts,
  quotations,
} from "../drizzle/schema";
import { logAudit } from "./admin-auth";
import { getDb } from "./db";
import { router } from "./_core/trpc";
import { adminOrManusAuthProcedure } from "./routers-admin-auth";

function isUnavailableProductionStorage(error: unknown) {
  const candidate = error as { code?: string; errno?: number; message?: string; cause?: { message?: string } };
  const message = `${candidate?.message ?? ""} ${candidate?.cause?.message ?? ""}`;
  return candidate?.code === "ER_NO_SUCH_TABLE"
    || candidate?.errno === 1146
    || /production(Job|StatusHistory)/i.test(message) && /doesn't exist|unknown table|not found/i.test(message);
}

type OrderSnapshot = {
  version: 1;
  order: Record<string, unknown>;
  [collection: string]: Record<string, unknown> | Array<Record<string, unknown>> | 1;
};

async function readSnapshotRows(db: any, table: any, condition: any, optional = false) {
  try {
    return await db.select().from(table).where(condition);
  } catch (error) {
    if (optional && isUnavailableProductionStorage(error)) return [];
    throw error;
  }
}

async function buildOrderSnapshot(db: any, orderId: number): Promise<OrderSnapshot> {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Pedido não encontrado para criar o snapshot." });
  const itemRows = await readSnapshotRows(db, orderItems, eq(orderItems.orderId, orderId));
  const itemIds = itemRows.map((item: { id: number }) => item.id);
  const itemCondition = (column: any) => itemIds.length > 0 ? inArray(column, itemIds) : eq(column, -1);
  const [financeiroRows, financialRecordRows, refundAuditRows, fiscalNoteRows, commissionRows, productionJobRows] = await Promise.all([
    readSnapshotRows(db, financeiro, eq(financeiro.pedidoId, orderId)),
    readSnapshotRows(db, financialRecords, eq(financialRecords.orderId, orderId)),
    readSnapshotRows(db, orderRefundAudits, eq(orderRefundAudits.orderId, orderId)),
    readSnapshotRows(db, fiscalNotes, eq(fiscalNotes.orderId, orderId)),
    readSnapshotRows(db, sellerCommissions, eq(sellerCommissions.orderId, orderId)),
    readSnapshotRows(db, productionJobs, eq(productionJobs.orderId, orderId), true),
  ]);
  const financeiroIds = financeiroRows.map((row: { id: number }) => row.id);
  const financialRecordIds = financialRecordRows.map((row: { id: number }) => row.id);
  const fiscalNoteIds = fiscalNoteRows.map((row: { id: number }) => row.id);
  const commissionIds = commissionRows.map((row: { id: number }) => row.id);
  const productionJobIds = productionJobRows.map((row: { id: number }) => row.id);
  const cashFlowConditions = [
    and(eq(cashFlowEntries.referenceType, "pedido"), eq(cashFlowEntries.referenceId, orderId)),
    and(eq(cashFlowEntries.referenceType, "order"), eq(cashFlowEntries.referenceId, orderId)),
    and(eq(cashFlowEntries.referenceType, "pedido_estorno"), eq(cashFlowEntries.referenceId, orderId)),
  ];
  if (financeiroIds.length > 0) cashFlowConditions.push(and(eq(cashFlowEntries.referenceType, "financeiro"), inArray(cashFlowEntries.referenceId, financeiroIds)));
  if (financialRecordIds.length > 0) cashFlowConditions.push(and(eq(cashFlowEntries.referenceType, "financial_record"), inArray(cashFlowEntries.referenceId, financialRecordIds)));
  const rows = await Promise.all([
    readSnapshotRows(db, fileChecks, itemCondition(fileChecks.orderItemId)),
    readSnapshotRows(db, orderItemAttributes, itemCondition(orderItemAttributes.orderItemId)),
    readSnapshotRows(db, orderItemExpeditions, or(eq(orderItemExpeditions.orderId, orderId), itemCondition(orderItemExpeditions.orderItemId))),
    readSnapshotRows(db, orderItemLogs, eq(orderItemLogs.orderId, orderId)),
    readSnapshotRows(db, orderItemVariations, itemCondition(orderItemVariations.orderItemId)),
    readSnapshotRows(db, expeditionAuditLogs, eq(expeditionAuditLogs.orderId, orderId)),
    readSnapshotRows(db, orderStatusHistory, eq(orderStatusHistory.orderId, orderId)),
    readSnapshotRows(db, orderArtPreviews, eq(orderArtPreviews.orderId, orderId)),
    readSnapshotRows(db, orderProductionStatusHistory, eq(orderProductionStatusHistory.orderId, orderId)),
    readSnapshotRows(db, productionStatusHistory, productionJobIds.length > 0 ? inArray(productionStatusHistory.productionJobId, productionJobIds) : eq(productionStatusHistory.productionJobId, -1), true),
    readSnapshotRows(db, financeiroNotificacoes, financeiroIds.length > 0 ? inArray(financeiroNotificacoes.financeiroId, financeiroIds) : eq(financeiroNotificacoes.financeiroId, -1)),
    readSnapshotRows(db, cashFlowEntries, or(...cashFlowConditions)),
    readSnapshotRows(db, paymentReceipts, eq(paymentReceipts.orderId, orderId)),
    readSnapshotRows(db, deletedReceivedAccounts, eq(deletedReceivedAccounts.orderId, orderId)),
    readSnapshotRows(db, fileValidations, eq(fileValidations.orderId, orderId)),
    readSnapshotRows(db, automationLogs, eq(automationLogs.orderId, orderId)),
    readSnapshotRows(db, shipments, eq(shipments.orderId, orderId)),
    readSnapshotRows(db, fiscalNoteItems, fiscalNoteIds.length > 0 ? inArray(fiscalNoteItems.fiscalNoteId, fiscalNoteIds) : eq(fiscalNoteItems.fiscalNoteId, -1)),
    readSnapshotRows(db, sellerCommissionPayments, commissionIds.length > 0 ? inArray(sellerCommissionPayments.commissionId, commissionIds) : eq(sellerCommissionPayments.commissionId, -1)),
    readSnapshotRows(db, orderPayments, eq(orderPayments.orderId, orderId)),
    readSnapshotRows(db, emailHistory, eq(emailHistory.orderId, orderId)),
    readSnapshotRows(db, deletedReceipts, eq(deletedReceipts.orderId, orderId)),
  ]);
  const [fileChecksRows, orderItemAttributesRows, orderItemExpeditionsRows, orderItemLogsRows, orderItemVariationsRows, expeditionAuditLogsRows, orderStatusHistoryRows, orderArtPreviewsRows, orderProductionStatusHistoryRows, productionStatusHistoryRows, financeiroNotificacoesRows, cashFlowEntriesRows, paymentReceiptsRows, deletedReceivedAccountsRows, fileValidationsRows, automationLogsRows, shipmentsRows, fiscalNoteItemsRows, sellerCommissionPaymentsRows, orderPaymentsRows, emailHistoryRows, deletedReceiptsRows] = rows;
  return {
    version: 1,
    order,
    orderItems: itemRows,
    fileChecks: fileChecksRows,
    orderItemAttributes: orderItemAttributesRows,
    orderItemExpeditions: orderItemExpeditionsRows,
    orderItemLogs: orderItemLogsRows,
    orderItemVariations: orderItemVariationsRows,
    expeditionAuditLogs: expeditionAuditLogsRows,
    orderStatusHistory: orderStatusHistoryRows,
    orderArtPreviews: orderArtPreviewsRows,
    orderProductionStatusHistory: orderProductionStatusHistoryRows,
    productionJobs: productionJobRows,
    productionStatusHistory: productionStatusHistoryRows,
    financeiro: financeiroRows,
    orderRefundAudits: refundAuditRows,
    financeiroNotificacoes: financeiroNotificacoesRows,
    financialRecords: financialRecordRows,
    cashFlowEntries: cashFlowEntriesRows,
    paymentReceipts: paymentReceiptsRows,
    deletedReceivedAccounts: deletedReceivedAccountsRows,
    fileValidations: fileValidationsRows,
    automationLogs: automationLogsRows,
    shipments: shipmentsRows,
    fiscalNotes: fiscalNoteRows,
    fiscalNoteItems: fiscalNoteItemsRows,
    sellerCommissions: commissionRows,
    sellerCommissionPayments: sellerCommissionPaymentsRows,
    orderPayments: orderPaymentsRows,
    emailHistory: emailHistoryRows,
    deletedReceipts: deletedReceiptsRows,
  } as OrderSnapshot;
}

export function reviveSnapshotRow(row: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(row).map(([key, value]) => {
    // JSON transforma Date em string ISO. Algumas tabelas legadas usam campos
    // como criadoEm/atualizadoEm, então a conversão não pode depender do nome.
    const looksLikeDate = typeof value === "string"
      && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/.test(value);
    return [key, looksLikeDate ? new Date(value as string) : value];
  }));
}

async function insertSnapshotRows(tx: any, table: any, rows: Array<Record<string, unknown>>, optional = false) {
  if (rows.length === 0) return;
  try {
    await tx.insert(table).values(rows.map(reviveSnapshotRow) as any);
  } catch (error) {
    if (optional && isUnavailableProductionStorage(error)) return;
    throw error;
  }
}

async function restoreOrderSnapshot(tx: any, snapshot: OrderSnapshot) {
  await insertSnapshotRows(tx, orders, [snapshot.order]);
  await insertSnapshotRows(tx, orderItems, snapshot.orderItems as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, financeiro, snapshot.financeiro as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, financialRecords, snapshot.financialRecords as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, orderRefundAudits, snapshot.orderRefundAudits as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, fiscalNotes, snapshot.fiscalNotes as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, sellerCommissions, snapshot.sellerCommissions as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, productionJobs, snapshot.productionJobs as Array<Record<string, unknown>>, true);
  await insertSnapshotRows(tx, fileChecks, snapshot.fileChecks as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, orderItemAttributes, snapshot.orderItemAttributes as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, orderItemExpeditions, snapshot.orderItemExpeditions as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, orderItemLogs, snapshot.orderItemLogs as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, orderItemVariations, snapshot.orderItemVariations as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, expeditionAuditLogs, snapshot.expeditionAuditLogs as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, orderStatusHistory, snapshot.orderStatusHistory as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, orderArtPreviews, snapshot.orderArtPreviews as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, orderProductionStatusHistory, snapshot.orderProductionStatusHistory as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, productionStatusHistory, snapshot.productionStatusHistory as Array<Record<string, unknown>>, true);
  await insertSnapshotRows(tx, financeiroNotificacoes, snapshot.financeiroNotificacoes as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, cashFlowEntries, snapshot.cashFlowEntries as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, paymentReceipts, snapshot.paymentReceipts as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, deletedReceivedAccounts, snapshot.deletedReceivedAccounts as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, fileValidations, snapshot.fileValidations as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, automationLogs, snapshot.automationLogs as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, shipments, snapshot.shipments as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, fiscalNoteItems, snapshot.fiscalNoteItems as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, sellerCommissionPayments, snapshot.sellerCommissionPayments as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, orderPayments, snapshot.orderPayments as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, emailHistory, snapshot.emailHistory as Array<Record<string, unknown>>);
  await insertSnapshotRows(tx, deletedReceipts, snapshot.deletedReceipts as Array<Record<string, unknown>>);
}

async function deleteProductionDependenciesForOrder(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, orderId: number) {
  await db.delete(orderProductionStatusHistory)
    .where(eq(orderProductionStatusHistory.orderId, orderId));

  let productionJobRows: Array<{ id: number }>;
  try {
    productionJobRows = await db.select({ id: productionJobs.id })
      .from(productionJobs)
      .where(eq(productionJobs.orderId, orderId));
  } catch (error) {
    if (isUnavailableProductionStorage(error)) return;
    throw error;
  }

  const productionJobIds = productionJobRows.map((job) => job.id);
  if (productionJobIds.length > 0) {
    try {
      await db.delete(productionStatusHistory)
        .where(inArray(productionStatusHistory.productionJobId, productionJobIds));
    } catch (error) {
      if (!isUnavailableProductionStorage(error)) throw error;
    }
  }

  try {
    await db.delete(productionJobs).where(eq(productionJobs.orderId, orderId));
  } catch (error) {
    if (!isUnavailableProductionStorage(error)) throw error;
  }
}

async function deleteFinancialDependenciesForOrder(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, orderId: number) {
  const [financeiroRows, financialRecordRows] = await Promise.all([
    db.select({ id: financeiro.id }).from(financeiro).where(eq(financeiro.pedidoId, orderId)),
    db.select({ id: financialRecords.id }).from(financialRecords).where(eq(financialRecords.orderId, orderId)),
  ]);
  const financeiroIds = financeiroRows.map((record) => record.id);
  const financialRecordIds = financialRecordRows.map((record) => record.id);

  if (financeiroIds.length > 0) {
    await db.delete(financeiroNotificacoes)
      .where(inArray(financeiroNotificacoes.financeiroId, financeiroIds));
  }

  const cashFlowReferences = [
    and(eq(cashFlowEntries.referenceType, "pedido"), eq(cashFlowEntries.referenceId, orderId)),
    and(eq(cashFlowEntries.referenceType, "order"), eq(cashFlowEntries.referenceId, orderId)),
    and(eq(cashFlowEntries.referenceType, "pedido_estorno"), eq(cashFlowEntries.referenceId, orderId)),
  ];
  if (financeiroIds.length > 0) {
    cashFlowReferences.push(
      and(eq(cashFlowEntries.referenceType, "financeiro"), inArray(cashFlowEntries.referenceId, financeiroIds)),
    );
  }
  if (financialRecordIds.length > 0) {
    cashFlowReferences.push(
      and(eq(cashFlowEntries.referenceType, "financial_record"), inArray(cashFlowEntries.referenceId, financialRecordIds)),
    );
  }
  await db.delete(cashFlowEntries).where(or(...cashFlowReferences));
  await db.delete(paymentReceipts).where(eq(paymentReceipts.orderId, orderId));
  await db.delete(orderRefundAudits).where(eq(orderRefundAudits.orderId, orderId));
  await db.delete(financeiro).where(eq(financeiro.pedidoId, orderId));
  await db.delete(deletedReceivedAccounts).where(eq(deletedReceivedAccounts.orderId, orderId));
}

async function unlinkQuotationForOrder(db: any, orderId: number) {
  const [order] = await db.select({ quotationId: orders.quotationId })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);
  const sourceQuotationCondition = order?.quotationId
    ? or(eq(quotations.convertedOrderId, orderId), eq(quotations.id, order.quotationId))
    : eq(quotations.convertedOrderId, orderId);
  await db.update(quotations)
    .set({ status: "aprovado", convertedOrderId: null } as any)
    .where(sourceQuotationCondition);
}

/** Remove todas as dependências de um pedido; a auditoria é gravada antes desta função. */
async function permanentlyDeleteOrder(db: any, orderId: number) {
  const itemRows = await db.select({ id: orderItems.id })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));
  const itemIds = itemRows.map((item: { id: number }) => item.id);

  if (itemIds.length > 0) {
    await db.delete(fileChecks).where(inArray(fileChecks.orderItemId, itemIds));
    await db.delete(orderItemAttributes).where(inArray(orderItemAttributes.orderItemId, itemIds));
    await db.delete(orderItemExpeditions).where(inArray(orderItemExpeditions.orderItemId, itemIds));
    await db.delete(orderItemLogs).where(inArray(orderItemLogs.orderItemId, itemIds));
    await db.delete(orderItemVariations).where(inArray(orderItemVariations.orderItemId, itemIds));
  }
  await db.delete(expeditionAuditLogs).where(eq(expeditionAuditLogs.orderId, orderId));
  await db.delete(orderStatusHistory).where(eq(orderStatusHistory.orderId, orderId));
  await db.delete(orderArtPreviews).where(eq(orderArtPreviews.orderId, orderId));
  await db.delete(orderItemExpeditions).where(eq(orderItemExpeditions.orderId, orderId));
  await db.delete(orderItemLogs).where(eq(orderItemLogs.orderId, orderId));
  await deleteProductionDependenciesForOrder(db, orderId);
  await deleteFinancialDependenciesForOrder(db, orderId);
  await db.delete(financialRecords).where(eq(financialRecords.orderId, orderId));
  await db.delete(fileValidations).where(eq(fileValidations.orderId, orderId));
  await db.delete(automationLogs).where(eq(automationLogs.orderId, orderId));
  await db.delete(shipments).where(eq(shipments.orderId, orderId));

  const fiscalNoteRows = await db.select({ id: fiscalNotes.id })
    .from(fiscalNotes)
    .where(eq(fiscalNotes.orderId, orderId));
  const fiscalNoteIds = fiscalNoteRows.map((note: { id: number }) => note.id);
  if (fiscalNoteIds.length > 0) {
    await db.delete(fiscalNoteItems).where(inArray(fiscalNoteItems.fiscalNoteId, fiscalNoteIds));
    await db.delete(fiscalNotes).where(inArray(fiscalNotes.id, fiscalNoteIds));
  }

  const commissionRows = await db.select({ id: sellerCommissions.id })
    .from(sellerCommissions)
    .where(eq(sellerCommissions.orderId, orderId));
  const commissionIds = commissionRows.map((commission: { id: number }) => commission.id);
  if (commissionIds.length > 0) {
    await db.delete(sellerCommissionPayments)
      .where(inArray(sellerCommissionPayments.commissionId, commissionIds));
    await db.delete(sellerCommissions)
      .where(eq(sellerCommissions.orderId, orderId));
  }
  await db.delete(orderPayments).where(eq(orderPayments.orderId, orderId));
  await db.delete(emailHistory).where(eq(emailHistory.orderId, orderId));
  await db.delete(deletedReceipts).where(eq(deletedReceipts.orderId, orderId));
  await unlinkQuotationForOrder(db, orderId);
  await db.delete(orderItems).where(eq(orderItems.orderId, orderId));
  await db.delete(orders).where(eq(orders.id, orderId));
  await db.delete(deletedOrders).where(eq(deletedOrders.orderId, orderId));
}

function requireAdmin(ctx: any) {
  const adminUser = ctx.adminUser;
  const isBackofficeAdmin = Boolean(adminUser)
    && (adminUser.role === "admin" || adminUser.role === "superadmin")
    && (!adminUser.accountScope || adminUser.accountScope === "administrator");
  if (!isBackofficeAdmin) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Apenas Admin ou Superadmin podem acessar a lixeira de pedidos." });
  }
  return adminUser;
}

export const ordersTrashRouter = router({
  list: adminOrManusAuthProcedure.query(async ({ ctx }) => {
    requireAdmin(ctx);
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });

    return db.select({
      trashId: deletedOrders.id,
      orderId: orders.id,
      orderNumber: orders.orderNumber,
      cliente: orders.deliveryFullName,
      valor: orders.totalPrice,
      status: orders.status,
      deletedAt: deletedOrders.deletedAt,
      deletedByAdminId: deletedOrders.deletedByAdminId,
      deletedByAdminName: deletedOrders.deletedByAdminName,
      deletionReason: deletedOrders.deletionReason,
    }).from(deletedOrders)
      .innerJoin(orders, eq(deletedOrders.orderId, orders.id))
      .orderBy(desc(deletedOrders.deletedAt));
  }),

  listAudits: adminOrManusAuthProcedure
    .input(z.object({
      orderNumber: z.string().trim().max(100).optional(),
      adminName: z.string().trim().max(255).optional(),
      dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
      requireAdmin(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
      const conditions = [] as any[];
      const orderSearch = input?.orderNumber?.trim();
      if (orderSearch) {
        const numericOrderId = Number(orderSearch);
        conditions.push(Number.isInteger(numericOrderId) && numericOrderId > 0
          ? or(like(deletedOrderAudits.orderNumber, `%${orderSearch}%`), eq(deletedOrderAudits.orderId, numericOrderId))
          : like(deletedOrderAudits.orderNumber, `%${orderSearch}%`));
      }
      if (input?.adminName) conditions.push(eq(deletedOrderAudits.deletedByAdminName, input.adminName));
      if (input?.dateFrom) conditions.push(gte(deletedOrderAudits.deletedAt, Date.parse(`${input.dateFrom}T00:00:00-03:00`)));
      if (input?.dateTo) conditions.push(lte(deletedOrderAudits.deletedAt, Date.parse(`${input.dateTo}T23:59:59.999-03:00`)));
      conditions.push(isNull(deletedOrderAudits.permanentlyDeletedAt));
      const trashConditions = [] as any[];
      if (orderSearch) {
        const numericOrderId = Number(orderSearch);
        trashConditions.push(Number.isInteger(numericOrderId) && numericOrderId > 0
          ? or(like(orders.orderNumber, `%${orderSearch}%`), eq(orders.id, numericOrderId))
          : like(orders.orderNumber, `%${orderSearch}%`));
      }
      if (input?.adminName) trashConditions.push(eq(deletedOrders.deletedByAdminName, input.adminName));
      if (input?.dateFrom) trashConditions.push(gte(deletedOrders.deletedAt, Date.parse(`${input.dateFrom}T00:00:00-03:00`)));
      if (input?.dateTo) trashConditions.push(lte(deletedOrders.deletedAt, Date.parse(`${input.dateTo}T23:59:59.999-03:00`)));
      const [auditRows, trashRows, administratorRows] = await Promise.all([
        db.select().from(deletedOrderAudits)
          .where(conditions.length > 0 ? and(...conditions) : undefined)
          .orderBy(desc(deletedOrderAudits.deletedAt)),
        db.select({
          id: deletedOrders.id,
          trashId: deletedOrders.id,
          orderId: orders.id,
          orderNumber: orders.orderNumber,
          clientName: orders.deliveryFullName,
          deletedByAdminId: deletedOrders.deletedByAdminId,
          deletedByAdminName: deletedOrders.deletedByAdminName,
          deletionReason: deletedOrders.deletionReason,
          deletedAt: deletedOrders.deletedAt,
        }).from(deletedOrders)
          .innerJoin(orders, eq(deletedOrders.orderId, orders.id))
          .where(trashConditions.length > 0 ? and(...trashConditions) : undefined)
          .orderBy(desc(deletedOrders.deletedAt)),
        db.select({ name: deletedOrderAudits.deletedByAdminName }).from(deletedOrderAudits)
          .unionAll(db.select({ name: deletedOrders.deletedByAdminName }).from(deletedOrders))
          .orderBy(deletedOrderAudits.deletedByAdminName),
      ]);
      const normalizedTrashRows = trashRows.map((row) => ({
        id: row.id,
        trashId: row.trashId,
        recordType: "trash" as const,
        orderId: row.orderId,
        orderNumber: row.orderNumber,
        clientName: row.clientName,
        deletedByAdminId: row.deletedByAdminId,
        deletedByAdminName: row.deletedByAdminName,
        deletionReason: row.deletionReason ?? "Motivo não informado",
        deletedAt: row.deletedAt,
        snapshotJson: null,
        restoredAt: null,
        restoredByAdminName: null,
        permanentlyDeletedAt: null,
        permanentlyDeletedByAdminName: null,
      }));
      const normalizedAuditRows = auditRows.map((row) => ({ ...row, recordType: "audit" as const }));
      const mergedRows = [...normalizedAuditRows, ...normalizedTrashRows].sort((left, right) => right.deletedAt - left.deletedAt);
      return {
        audits: mergedRows,
        administrators: Array.from(new Set(administratorRows.map((row) => row.name).filter((name): name is string => Boolean(name)))),
      };
    }),

  moveToTrash: adminOrManusAuthProcedure
    .input(z.object({ orderId: z.number().int().positive(), reason: z.string().trim().min(3, "Informe um motivo com pelo menos 3 caracteres.").max(1000) }))
    .mutation(async ({ ctx, input }) => {
      const adminUser = requireAdmin(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
      const [order] = await db.select().from(orders).where(eq(orders.id, input.orderId)).limit(1);
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Pedido não encontrado." });
      const [existing] = await db.select({ id: deletedOrders.id }).from(deletedOrders).where(eq(deletedOrders.orderId, input.orderId)).limit(1);
      if (existing) throw new TRPCError({ code: "CONFLICT", message: "Este pedido já está na lixeira." });

      await db.insert(deletedOrders).values({ orderId: input.orderId, deletedByAdminId: adminUser.adminId, deletedByAdminName: adminUser.name, deletionReason: input.reason, deletedAt: Date.now() });
      await logAudit({ adminId: adminUser.adminId, adminName: adminUser.name, action: "move_order_to_trash", entity: "deletedOrders", entityId: String(input.orderId), before: { orderNumber: order.orderNumber, status: order.status }, after: { deletionReason: input.reason }, ipAddress: ctx.req.ip });
      return { success: true };
    }),

  /** Exclusão iniciada em Todos os Pedidos: cascata imediata com justificativa. */
  deleteOrder: adminOrManusAuthProcedure
    .input(z.object({
      orderId: z.number().int().positive(),
      reason: z.string().trim().min(3, "Informe um motivo com pelo menos 3 caracteres.").max(1000),
    }))
    .mutation(async ({ ctx, input }) => {
      const adminUser = requireAdmin(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
      const [order] = await db.select().from(orders).where(eq(orders.id, input.orderId)).limit(1);
      if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Pedido não encontrado." });

      const deletedAt = Date.now();
      await db.transaction(async (tx) => {
        const snapshot = await buildOrderSnapshot(tx, input.orderId);
        await tx.insert(deletedOrderAudits).values({
          orderId: order.id,
          orderNumber: order.orderNumber,
          clientName: order.deliveryFullName || null,
          deletedByAdminId: adminUser.adminId,
          deletedByAdminName: adminUser.name,
          deletionReason: input.reason.trim(),
          deletedAt,
          snapshotJson: JSON.stringify(snapshot),
        });
        await permanentlyDeleteOrder(tx, input.orderId);
      });

      await logAudit({
        adminId: adminUser.adminId,
        adminName: adminUser.name,
        action: "delete_order_cascade",
        entity: "orders",
        entityId: String(input.orderId),
        before: { orderNumber: order.orderNumber, status: order.status },
        after: { deletedAt, deletionReason: input.reason.trim() },
        ipAddress: ctx.req.ip,
      });
      return { success: true, orderNumber: order.orderNumber };
    }),

  restoreAudit: adminOrManusAuthProcedure
    .input(z.object({ auditId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const adminUser = requireAdmin(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
      const [audit] = await db.select().from(deletedOrderAudits).where(eq(deletedOrderAudits.id, input.auditId)).limit(1);
      if (!audit) throw new TRPCError({ code: "NOT_FOUND", message: "Registro de exclusão não encontrado." });
      if (audit.restoredAt) throw new TRPCError({ code: "CONFLICT", message: "Este pedido já foi restaurado." });
      if (!audit.snapshotJson) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "Esta exclusão foi realizada antes do snapshot restaurável e não pode ser reconstituída automaticamente." });
      let snapshot: OrderSnapshot;
      try {
        snapshot = JSON.parse(audit.snapshotJson) as OrderSnapshot;
        if (snapshot.version !== 1 || !snapshot.order || !Array.isArray(snapshot.orderItems)) throw new Error("snapshot inválido");
      } catch {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "O snapshot do pedido está inválido e não pode ser restaurado." });
      }
      const [existingOrder] = await db.select({ id: orders.id }).from(orders).where(eq(orders.id, audit.orderId)).limit(1);
      if (existingOrder) throw new TRPCError({ code: "CONFLICT", message: "Já existe um pedido ativo com este identificador." });
      const restoredAt = Date.now();
      await db.transaction(async (tx) => {
        await restoreOrderSnapshot(tx, snapshot);
        await tx.update(deletedOrderAudits).set({
          restoredAt,
          restoredByAdminId: adminUser.adminId,
          restoredByAdminName: adminUser.name,
        }).where(eq(deletedOrderAudits.id, audit.id));
      });
      await logAudit({
        adminId: adminUser.adminId,
        adminName: adminUser.name,
        action: "restore_deleted_order",
        entity: "deletedOrderAudits",
        entityId: String(audit.id),
        before: { orderId: audit.orderId, orderNumber: audit.orderNumber, deletedAt: audit.deletedAt },
        after: { restoredAt, restoredOrderId: audit.orderId },
        ipAddress: ctx.req.ip,
      });
      return { success: true, orderNumber: audit.orderNumber };
    }),

  restore: adminOrManusAuthProcedure
    .input(z.object({ orderId: z.number().int().positive() }))
    .mutation(async ({ ctx, input }) => {
      const adminUser = requireAdmin(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
      const [trashItem] = await db.select().from(deletedOrders).where(eq(deletedOrders.orderId, input.orderId)).limit(1);
      if (!trashItem) throw new TRPCError({ code: "NOT_FOUND", message: "Este pedido não está na lixeira." });
      await db.delete(deletedOrders).where(eq(deletedOrders.orderId, input.orderId));
      await logAudit({ adminId: adminUser.adminId, adminName: adminUser.name, action: "restore_order_from_trash", entity: "deletedOrders", entityId: String(input.orderId), before: { deletedAt: trashItem.deletedAt }, after: { restoredAt: Date.now() }, ipAddress: ctx.req.ip });
      return { success: true };
    }),

  permanentlyDelete: adminOrManusAuthProcedure
    .input(z.object({
      auditId: z.number().int().positive().optional(),
      orderId: z.number().int().positive().optional(),
    }).refine((value) => Boolean(value.auditId || value.orderId), "Informe o registro que será apagado."))
    .mutation(async ({ ctx, input }) => {
      const adminUser = requireAdmin(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
      if (input.orderId) {
        const [trashItem] = await db.select().from(deletedOrders).where(eq(deletedOrders.orderId, input.orderId)).limit(1);
        if (!trashItem) throw new TRPCError({ code: "NOT_FOUND", message: "Apenas pedidos na lixeira podem ser excluídos permanentemente." });
        const [order] = await db.select().from(orders).where(eq(orders.id, input.orderId)).limit(1);
        await permanentlyDeleteOrder(db, input.orderId);
        await logAudit({ adminId: adminUser.adminId, adminName: adminUser.name, action: "permanently_delete_order_from_trash", entity: "deletedOrders", entityId: String(input.orderId), before: { orderNumber: order?.orderNumber, deletionReason: trashItem.deletionReason }, after: { permanentlyDeletedAt: Date.now() }, ipAddress: ctx.req.ip });
        return { success: true, orderNumber: order?.orderNumber ?? String(input.orderId) };
      }
      if (!input.auditId) throw new TRPCError({ code: "BAD_REQUEST", message: "Informe o registro de auditoria." });
      const auditId = input.auditId;
      const [audit] = await db.select().from(deletedOrderAudits).where(eq(deletedOrderAudits.id, auditId)).limit(1);
      if (!audit) throw new TRPCError({ code: "NOT_FOUND", message: "Registro de auditoria não encontrado." });
      if (audit.permanentlyDeletedAt) {
        return { success: true, alreadyDeleted: true, orderNumber: audit.orderNumber };
      }
      const permanentlyDeletedAt = Date.now();
      await db.update(deletedOrderAudits).set({
        snapshotJson: null,
        permanentlyDeletedAt,
        permanentlyDeletedByAdminId: adminUser.adminId,
        permanentlyDeletedByAdminName: adminUser.name,
      }).where(eq(deletedOrderAudits.id, auditId));
      await logAudit({
        adminId: adminUser.adminId,
        adminName: adminUser.name,
        action: "permanently_delete_order_audit",
        entity: "deletedOrderAudits",
        entityId: String(auditId),
        before: { orderId: audit.orderId, orderNumber: audit.orderNumber, snapshotPresent: true },
        after: { permanentlyDeletedAt, permanentlyDeletedByAdminName: adminUser.name, snapshotPresent: false },
        ipAddress: ctx.req.ip,
      });
      return { success: true, orderNumber: audit.orderNumber };
    }),
});
