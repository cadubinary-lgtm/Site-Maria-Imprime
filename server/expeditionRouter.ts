import { TRPCError } from "@trpc/server";
import { and, desc, eq, gte, inArray, like, lte, notInArray, or, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getDb, recordProductionStatusHistory } from "./db";
import { publicProcedure, router } from "./_core/trpc";
import { adminOrManusAuthProcedure } from "./routers-admin-auth";
import { adminAccounts, expeditionAuditLogs, orderArtPreviews, orderItemExpeditions, orderItemLogs, orderItems, orders, storeSettings } from "../drizzle/schema";
import { createExpeditionToken, getExpeditionSecuritySettings, isExpeditionTokenExpired, isValidExpeditionToken } from "./expeditionSecurity";
import { hashPassword } from "./admin-auth";

const ACTIVE_EXPEDITION_STATUSES = ["aguardando_expedicao", "pronto_retirada", "em_transporte"] as const;
const READY_FOR_EXPEDITION_STATUSES = ["acabamento_finalizado", "pronto_retirada", "pronto_entrega"] as const;
const EXPEDITION_STATUS_BY_ORDER_STATUS = {
  pronto_retirada: "pronto_retirada",
  em_transporte: "em_transporte",
  entregue: "entregue",
} as const;
const ALLOWED_EXPEDITION_SECTORS = ["Produção", "Acabamento", "Expedição"] as const;
const isAllowedSector = (sector: string | null | undefined): sector is typeof ALLOWED_EXPEDITION_SECTORS[number] => Boolean(sector && (ALLOWED_EXPEDITION_SECTORS as readonly string[]).includes(sector));

function requireOperationalAccess(ctx: any) {
  if (ctx.adminUser?.role === "seller") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "A expedição é restrita à equipe administrativa e de produção.",
    });
  }
}

function getOperator(ctx: any) {
  return {
    id: ctx.adminUser?.adminId ?? ctx.adminUser?.id,
    name: ctx.adminUser?.name ?? "Operador de expedição",
  };
}

function requireExpeditionSettingsAdmin(ctx: any) {
  const role = ctx.adminUser?.role ?? ctx.user?.role;
  const isAdminRole = role === "admin" || role === "superadmin";
  // A sessão Manus não possui accountScope; nesse caso o role administrativo
  // já é a autoridade. Sessões locais continuam obrigadas ao escopo correto.
  const isManusAdmin = ctx.authType === "manus" && isAdminRole;
  const isLocalAdministrator = ctx.adminUser?.accountScope === "administrator";
  if (!isAdminRole || (!isManusAdmin && !isLocalAdministrator)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Apenas administradores podem alterar a segurança da expedição." });
  }
}

/**
 * Fila de itens finalizados. Inclui pedidos legados que ainda estejam na etapa
 * Acabamento Finalizado, mesmo antes da primeira impressão da etiqueta.
 */
export const expeditionRouter = router({
  getMobileSettings: adminOrManusAuthProcedure.query(async ({ ctx }) => {
    requireExpeditionSettingsAdmin(ctx);
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });
    const [settings] = await db.select({ qrExpirationDays: storeSettings.expeditionQrExpirationDays })
      .from(storeSettings).where(eq(storeSettings.id, 1)).limit(1);
    return { qrExpirationDays: settings?.qrExpirationDays ?? 30 };
  }),

  updateMobileSettings: adminOrManusAuthProcedure
    .input(z.object({ qrExpirationDays: z.number().int().min(1).max(3650) }))
    .mutation(async ({ input, ctx }) => {
      requireExpeditionSettingsAdmin(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });
      await db.insert(storeSettings).values({ id: 1, expeditionQrExpirationDays: input.qrExpirationDays } as any).onDuplicateKeyUpdate({
        set: { expeditionQrExpirationDays: input.qrExpirationDays, updatedAt: new Date() } as any,
      });
      return { success: true, qrExpirationDays: input.qrExpirationDays };
    }),

  getMobileOperators: publicProcedure
    .input(z.object({ orderItemId: z.number().int().positive(), token: z.string().min(1) }))
    .query(async ({ input }) => {
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });
    const [item] = await db.select({ orderId: orders.id }).from(orderItems).innerJoin(orders, eq(orderItems.orderId, orders.id)).where(eq(orderItems.id, input.orderItemId)).limit(1);
    if (!item || !isValidExpeditionToken(item.orderId, input.orderItemId, input.token) || await isExpeditionTokenExpired(input.token)) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Este QR Code não é válido ou expirou." });
    }
    return db.select({ id: adminAccounts.id, name: adminAccounts.name, sector: adminAccounts.expeditionSector })
      .from(adminAccounts)
      .where(and(eq(adminAccounts.status, "active"), eq(adminAccounts.role, "production"), eq(adminAccounts.accountScope, "operator"), sql`${adminAccounts.expeditionPinHash} IS NOT NULL`, inArray(adminAccounts.expeditionSector, [...ALLOWED_EXPEDITION_SECTORS])));
  }),

  listMobileOperators: adminOrManusAuthProcedure.query(async ({ ctx }) => {
    requireExpeditionSettingsAdmin(ctx);
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });
    return db.select({ id: adminAccounts.id, name: adminAccounts.name, email: adminAccounts.email, role: adminAccounts.role, status: adminAccounts.status, sector: adminAccounts.expeditionSector, hasPin: sql<boolean>`${adminAccounts.expeditionPinHash} IS NOT NULL` })
      .from(adminAccounts)
      .where(and(eq(adminAccounts.role, "production"), eq(adminAccounts.accountScope, "operator")))
      .orderBy(desc(adminAccounts.createdAt));
  }),

  updateMobileOperator: adminOrManusAuthProcedure
    .input(z.object({ id: z.number().int().positive(), pin: z.string().regex(/^\d{4}$/).optional(), sector: z.enum(["Produção", "Acabamento", "Expedição"]) }))
    .mutation(async ({ input, ctx }) => {
      requireExpeditionSettingsAdmin(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });
      const update: Record<string, unknown> = { expeditionSector: input.sector, updatedAt: Date.now() };
      if (input.pin) update.expeditionPinHash = await hashPassword(input.pin);
      await db.update(adminAccounts).set(update as any).where(and(eq(adminAccounts.id, input.id), eq(adminAccounts.accountScope, "operator")));
      return { success: true };
    }),

  listAuditLogs: adminOrManusAuthProcedure
    .input(z.object({
      operator: z.string().trim().max(150).optional(),
      sector: z.enum(["todos", "Produção", "Acabamento", "Expedição"]).default("todos"),
      dateFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
      dateTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    }).optional())
    .query(async ({ ctx, input }) => {
    requireExpeditionSettingsAdmin(ctx);
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });
    const filters = [] as any[];
    filters.push(or(
      like(expeditionAuditLogs.action, "%QR Code%"),
      like(expeditionAuditLogs.action, "Status alterado para%"),
      like(expeditionAuditLogs.action, "Expedição:%"),
    ));
    if (input?.operator) filters.push(like(expeditionAuditLogs.operatorName, `%${input.operator}%`));
    if (input?.sector && input.sector !== "todos") filters.push(eq(expeditionAuditLogs.sector, input.sector));
    if (input?.dateFrom) filters.push(gte(expeditionAuditLogs.createdAt, new Date(`${input.dateFrom}T00:00:00.000Z`)));
    if (input?.dateTo) {
      const nextDay = new Date(`${input.dateTo}T00:00:00.000Z`);
      nextDay.setUTCDate(nextDay.getUTCDate() + 1);
      filters.push(lte(expeditionAuditLogs.createdAt, new Date(nextDay.getTime() - 1)));
    }
    return db.select().from(expeditionAuditLogs)
      .where(filters.length ? and(...filters) : undefined)
      .orderBy(desc(expeditionAuditLogs.createdAt)).limit(500);
  }),

  listReadyItems: adminOrManusAuthProcedure.query(async ({ ctx }) => {
    requireOperationalAccess(ctx);
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });

    const rows = await db
      .select({
        expeditionId: orderItemExpeditions.id,
        expeditionStatus: orderItemExpeditions.status,
        etiquetaImpressa: orderItemExpeditions.etiquetaImpressa,
        labelPrintCount: orderItemExpeditions.labelPrintCount,
        labelLastPrintedAt: orderItemExpeditions.labelLastPrintedAt,
        deliveryProtocol: orderItemExpeditions.deliveryProtocol,
        expeditionUpdatedAt: orderItemExpeditions.updatedAt,
        orderId: orders.id,
        orderNumber: orders.orderNumber,
        purchaseDate: orders.createdAt,
        orderStatus: orders.status,
        productionStatus: orders.productionStatus,
        shippingMethod: orders.shippingMethod,
        shippingLabel: orders.shippingLabel,
        deliveryFullName: orders.deliveryFullName,
        guestName: orders.guestName,
        deliveryPhone: orders.deliveryPhone,
        deliveryStreet: orders.deliveryStreet,
        deliveryNumber: orders.deliveryNumber,
        deliveryComplement: orders.deliveryComplement,
        deliveryNeighborhood: orders.deliveryNeighborhood,
        deliveryCity: orders.deliveryCity,
        deliveryState: orders.deliveryState,
        deliveryZipCode: orders.deliveryZipCode,
        paymentMethod: orders.paymentMethod,
        paymentStatus: orders.paymentStatus,
        shippingEstimatedDays: orders.shippingEstimatedDays,
        orderItemId: orderItems.id,
        productName: orderItems.productName,
        artFileUrl: orderItems.artFileUrl,
        preProductionStatus: orderItems.preProductionStatus,
        correctionAction: orderItems.correctionAction,
        quantity: orderItems.quantity,
        customDimensions: orderItems.customDimensions,
        selectedAttributes: orderItems.selectedAttributes,
        variationSnapshot: orderItems.variationSnapshot,
        itemShippingLabel: orderItems.shippingLabel,
        prazoName: orderItems.prazoName,
        prazoHours: orderItems.prazoHours,
        urgencySurcharge: orderItems.urgencySurcharge,
        notes: orderItems.notes,
        forecastDate: orderItems.forecastDate,
        forecastLabel: orderItems.forecastLabel,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .leftJoin(orderItemExpeditions, eq(orderItemExpeditions.orderItemId, orderItems.id))
      .where(and(
        notInArray(orders.status, ["entregue", "cancelado"]),
        or(
          // O item permanece disponível para etiqueta mesmo quando o status
          // individual já foi promovido para retirada/envio antes da impressão.
          inArray(orderItems.preProductionStatus, ["acabamento_finalizado", "pronto_retirada", "pronto_entrega"]),
          inArray(orderItemExpeditions.status, ACTIVE_EXPEDITION_STATUSES),
        ),
      ))
      .orderBy(desc(orderItemExpeditions.updatedAt), desc(orders.updatedAt));

    const itemIds = rows.map((row) => row.orderItemId);
    const approvedPreviewRows = itemIds.length > 0
      ? await db.select({ orderItemId: orderArtPreviews.orderItemId, imageUrl: orderArtPreviews.imageUrl })
        .from(orderArtPreviews)
        .where(and(
          inArray(orderArtPreviews.orderItemId, itemIds),
          inArray(orderArtPreviews.status, ["arte_final_aprovada", "arte_final_aprovada_pelo_cliente", "aprovada", "approved"]),
        ))
        .orderBy(desc(orderArtPreviews.createdAt))
      : [];
    const latestApprovedPreviewByItem = new Map<number, string>();
    for (const preview of approvedPreviewRows) {
      if (preview.orderItemId != null && !latestApprovedPreviewByItem.has(preview.orderItemId)) {
        latestApprovedPreviewByItem.set(preview.orderItemId, preview.imageUrl);
      }
    }
    const orderIds = Array.from(new Set(rows.map((row) => row.orderId)));
    const allOrderItems = orderIds.length > 0
      ? await db.select({ orderId: orderItems.orderId, orderItemId: orderItems.id })
        .from(orderItems)
        .where(inArray(orderItems.orderId, orderIds))
        .orderBy(orderItems.id)
      : [];
    const itemIdsByOrder = new Map<number, number[]>();
    for (const row of allOrderItems) {
      const ids = itemIdsByOrder.get(row.orderId) ?? [];
      ids.push(row.orderItemId);
      itemIdsByOrder.set(row.orderId, ids);
    }
    return rows.map((row) => {
      const itemIds = itemIdsByOrder.get(row.orderId) ?? [row.orderItemId];
      return {
      ...row,
      itemNumber: itemIds.indexOf(row.orderItemId) + 1,
      itemTotal: itemIds.length,
      approvedArtPreviewUrl: latestApprovedPreviewByItem.get(row.orderItemId) ?? row.artFileUrl ?? null,
      };
    });
  }),

  getTrackingItem: adminOrManusAuthProcedure
    .input(z.object({ orderItemId: z.number().int().positive() }))
    .query(async ({ input, ctx }) => {
      requireOperationalAccess(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });

      const [item] = await db
        .select({
          expeditionId: orderItemExpeditions.id,
          expeditionStatus: orderItemExpeditions.status,
          etiquetaImpressa: orderItemExpeditions.etiquetaImpressa,
          labelPrintCount: orderItemExpeditions.labelPrintCount,
          deliveryProtocol: orderItemExpeditions.deliveryProtocol,
          orderId: orders.id,
          orderNumber: orders.orderNumber,
          purchaseDate: orders.createdAt,
          orderStatus: orders.status,
          productionStatus: orders.productionStatus,
          shippingMethod: orders.shippingMethod,
          shippingLabel: orders.shippingLabel,
          deliveryFullName: orders.deliveryFullName,
          guestName: orders.guestName,
          deliveryPhone: orders.deliveryPhone,
          orderItemId: orderItems.id,
          productName: orderItems.productName,
          preProductionStatus: orderItems.preProductionStatus,
          quantity: orderItems.quantity,
          customDimensions: orderItems.customDimensions,
          selectedAttributes: orderItems.selectedAttributes,
          variationSnapshot: orderItems.variationSnapshot,
          itemShippingLabel: orderItems.shippingLabel,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .leftJoin(orderItemExpeditions, eq(orderItemExpeditions.orderItemId, orderItems.id))
        .where(eq(orderItems.id, input.orderItemId))
        .limit(1);

      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Item de expedição não encontrado." });
      const isLegacyReady = READY_FOR_EXPEDITION_STATUSES.includes(item.preProductionStatus as typeof READY_FOR_EXPEDITION_STATUSES[number]);
      if (!item.expeditionId && !isLegacyReady) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este item não está disponível para expedição." });
      }
      return item;
    }),

  getSecureTrackingItem: publicProcedure
    .input(z.object({ orderItemId: z.number().int().positive(), token: z.string().min(1) }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });
      const [item] = await db
        .select({
          expeditionId: orderItemExpeditions.id,
          expeditionStatus: orderItemExpeditions.status,
          orderId: orders.id,
          orderNumber: orders.orderNumber,
          orderStatus: orders.status,
          productionStatus: orders.productionStatus,
          shippingMethod: orders.shippingMethod,
          shippingLabel: orders.shippingLabel,
          deliveryFullName: orders.deliveryFullName,
          guestName: orders.guestName,
          deliveryPhone: orders.deliveryPhone,
          orderItemId: orderItems.id,
          productName: orderItems.productName,
          preProductionStatus: orderItems.preProductionStatus,
          quantity: orderItems.quantity,
          customDimensions: orderItems.customDimensions,
          selectedAttributes: orderItems.selectedAttributes,
          variationSnapshot: orderItems.variationSnapshot,
          itemShippingLabel: orderItems.shippingLabel,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .leftJoin(orderItemExpeditions, eq(orderItemExpeditions.orderItemId, orderItems.id))
        .where(eq(orderItems.id, input.orderItemId))
        .limit(1);
      if (!item || !isValidExpeditionToken(item.orderId, item.orderItemId, input.token)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este QR Code não é válido ou não está autorizado." });
      }
      if (await isExpeditionTokenExpired(input.token)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "❌ Este QR Code expirou pelo tempo limite de armazenamento na expedição. Solicite uma nova etiqueta ao administrador." });
      }
      const isBlocked = item.orderStatus === "entregue" || item.orderStatus === "cancelado" || ["pronto_retirada", "em_transporte", "entregue"].includes(item.expeditionStatus ?? "");
      return { ...item, isBlocked, trackingToken: input.token };
    }),

  getSecureTrackingLink: adminOrManusAuthProcedure
    .input(z.object({ orderItemId: z.number().int().positive(), origin: z.string().url() }))
    .query(async ({ input, ctx }) => {
      requireOperationalAccess(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });
      const [item] = await db.select({
        orderId: orderItems.orderId,
        orderItemId: orderItems.id,
        expeditionId: orderItemExpeditions.id,
        orderStatus: orders.status,
        productionStatus: orders.productionStatus,
        preProductionStatus: orderItems.preProductionStatus,
      })
        .from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .leftJoin(orderItemExpeditions, eq(orderItemExpeditions.orderItemId, orderItems.id))
        .where(eq(orderItems.id, input.orderItemId)).limit(1);
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Item de expedição não encontrado." });
      if (!item.expeditionId && !READY_FOR_EXPEDITION_STATUSES.includes(item.preProductionStatus as typeof READY_FOR_EXPEDITION_STATUSES[number])) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este item ainda não foi liberado para expedição." });
      }
      const origin = new URL(input.origin);
      if (!['http:', 'https:'].includes(origin.protocol)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Origem inválida para o link da etiqueta." });
      }
      const token = createExpeditionToken(item.orderId, item.orderItemId);
      return { url: `${origin.origin}/expedicao/rastreio/${item.orderItemId}?token=${encodeURIComponent(token)}` };
    }),

  getMobileOperator: publicProcedure
    .input(z.object({ operatorId: z.number().int().positive() }))
    .query(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });
      const [operator] = await db.select({ id: adminAccounts.id, name: adminAccounts.name, sector: adminAccounts.expeditionSector })
        .from(adminAccounts)
        .where(and(eq(adminAccounts.id, input.operatorId), eq(adminAccounts.role, "production"), eq(adminAccounts.accountScope, "operator"), eq(adminAccounts.status, "active")))
        .limit(1);
      if (!operator?.sector || !isAllowedSector(operator.sector)) throw new TRPCError({ code: "FORBIDDEN", message: "Operador sem setor autorizado para a expedição." });
      return operator;
    }),

  verifyTrackingPin: publicProcedure
    .input(z.object({ orderItemId: z.number().int().positive(), operatorId: z.number().int().positive(), token: z.string().min(1), pin: z.string().regex(/^\d{4}$/) }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });
      const [item] = await db.select({ orderId: orders.id, orderStatus: orders.status, expeditionStatus: orderItemExpeditions.status })
        .from(orderItems).innerJoin(orders, eq(orderItems.orderId, orders.id))
        .leftJoin(orderItemExpeditions, eq(orderItemExpeditions.orderItemId, orderItems.id))
        .where(eq(orderItems.id, input.orderItemId)).limit(1);
      if (!item || !isValidExpeditionToken(item.orderId, input.orderItemId, input.token)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este QR Code não é válido ou não está autorizado." });
      }
      if (item.orderStatus === "entregue" || item.orderStatus === "cancelado" || ["pronto_retirada", "em_transporte", "entregue"].includes(item.expeditionStatus ?? "")) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este QR Code não está mais ativo porque este item já avançou na expedição ou o pedido foi cancelado." });
      }
      if (await isExpeditionTokenExpired(input.token)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "❌ Este QR Code expirou pelo tempo limite de armazenamento na expedição. Solicite uma nova etiqueta ao administrador." });
      }
      const [operator] = await db.select({ id: adminAccounts.id, name: adminAccounts.name, sector: adminAccounts.expeditionSector, pinHash: adminAccounts.expeditionPinHash })
        .from(adminAccounts).where(and(eq(adminAccounts.id, input.operatorId), eq(adminAccounts.role, "production"), eq(adminAccounts.accountScope, "operator"), eq(adminAccounts.status, "active"))).limit(1);
      if (!operator?.pinHash || !isAllowedSector(operator.sector) || !await bcrypt.compare(input.pin, operator.pinHash)) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "PIN incorreto ou operador sem permissão para a expedição." });
      }
      await db.insert(expeditionAuditLogs).values({ operatorId: operator.id, operatorName: operator.name, sector: operator.sector, action: "PIN validado e QR Code acessado", orderId: item.orderId, orderItemId: input.orderItemId });
      return { success: true };
    }),

  markLabelPrinted: adminOrManusAuthProcedure
    .input(z.object({ orderItemId: z.number().int().positive() }))
    .mutation(async ({ input, ctx }) => {
      requireOperationalAccess(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });

      const [item] = await db.select({
        id: orderItems.id,
        orderId: orderItems.orderId,
        expeditionId: orderItemExpeditions.id,
        orderStatus: orders.status,
        productionStatus: orders.productionStatus,
        shippingMethod: orders.shippingMethod,
        deliveryStreet: orders.deliveryStreet,
        preProductionStatus: orderItems.preProductionStatus,
      }).from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .leftJoin(orderItemExpeditions, eq(orderItemExpeditions.orderItemId, orderItems.id))
        .where(eq(orderItems.id, input.orderItemId)).limit(1);
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Item do pedido não encontrado." });
      if (!item.expeditionId && !READY_FOR_EXPEDITION_STATUSES.includes(item.preProductionStatus as typeof READY_FOR_EXPEDITION_STATUSES[number])) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este item ainda não foi liberado para expedição." });
      }

      const now = new Date();
      await db.insert(orderItemExpeditions).values({
        orderId: item.orderId,
        orderItemId: item.id,
        status: "aguardando_expedicao",
        etiquetaImpressa: true,
        labelPrintCount: 1,
        labelLastPrintedAt: now,
      } as any).onDuplicateKeyUpdate({
        set: {
          labelPrintCount: sql`${orderItemExpeditions.labelPrintCount} + 1`,
          etiquetaImpressa: true,
          labelLastPrintedAt: now,
          updatedAt: now,
        } as any,
      });
      const readyStatus = item.shippingMethod === "retirada"
        || item.shippingMethod === "pickup"
        || item.shippingMethod === "retirar"
        || !item.deliveryStreet
        ? "pronto_retirada"
        : "pronto_entrega";
      await db.update(orderItems)
        .set({ preProductionStatus: readyStatus as any, updatedAt: now } as any)
        .where(eq(orderItems.id, item.id));
      return { success: true };
    }),

  markLabelsPrinted: adminOrManusAuthProcedure
    .input(z.object({ orderItemIds: z.array(z.number().int().positive()).min(1) }))
    .mutation(async ({ input, ctx }) => {
      requireOperationalAccess(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });

      const orderItemIds = Array.from(new Set(input.orderItemIds));
      const items = await db.select({
        id: orderItems.id,
        orderId: orderItems.orderId,
        expeditionId: orderItemExpeditions.id,
        orderStatus: orders.status,
        productionStatus: orders.productionStatus,
        shippingMethod: orders.shippingMethod,
        deliveryStreet: orders.deliveryStreet,
        preProductionStatus: orderItems.preProductionStatus,
      }).from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .leftJoin(orderItemExpeditions, eq(orderItemExpeditions.orderItemId, orderItems.id))
        .where(inArray(orderItems.id, orderItemIds));

      if (items.length !== orderItemIds.length) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Um ou mais itens selecionados não foram encontrados." });
      }
      const unavailableItem = items.find((item) => !item.expeditionId && !READY_FOR_EXPEDITION_STATUSES.includes(item.preProductionStatus as typeof READY_FOR_EXPEDITION_STATUSES[number]));
      if (unavailableItem) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Um ou mais itens selecionados não estão disponíveis para expedição." });
      }

      const now = new Date();
      await db.transaction(async (tx) => {
        for (const item of items) {
          await tx.insert(orderItemExpeditions).values({
            orderId: item.orderId,
            orderItemId: item.id,
            status: "aguardando_expedicao",
            etiquetaImpressa: true,
            labelPrintCount: 1,
            labelLastPrintedAt: now,
          } as any).onDuplicateKeyUpdate({
            set: {
              labelPrintCount: sql`${orderItemExpeditions.labelPrintCount} + 1`,
              etiquetaImpressa: true,
              labelLastPrintedAt: now,
              updatedAt: now,
            } as any,
          });
          const readyStatus = item.shippingMethod === "retirada"
            || item.shippingMethod === "pickup"
            || item.shippingMethod === "retirar"
            || !item.deliveryStreet
            ? "pronto_retirada"
            : "pronto_entrega";
          await tx.update(orderItems)
            .set({ preProductionStatus: readyStatus as any, updatedAt: now } as any)
            .where(eq(orderItems.id, item.id));
        }
      });
      return { success: true, printedCount: items.length };
    }),

  updateTrackingStatus: publicProcedure
    .input(z.object({
      orderItemId: z.number().int().positive(),
      status: z.enum(["pronto_retirada", "em_transporte", "entregue"]),
      token: z.string().min(1),
      operatorId: z.number().int().positive(),
      pin: z.string().regex(/^\d{4}$/),
      deliveryProtocol: z.object({
        pickupType: z.enum(["cliente", "terceiros"]),
        responsibleName: z.string().min(1),
        cpf: z.string().min(1),
        relationship: z.string().optional(),
        deliveredAt: z.string(),
      }).optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });

      const [item] = await db.select({
        id: orderItems.id,
        orderId: orderItems.orderId,
        productName: orderItems.productName,
        expeditionId: orderItemExpeditions.id,
        expeditionStatus: orderItemExpeditions.status,
        orderStatus: orders.status,
        productionStatus: orders.productionStatus,
        preProductionStatus: orderItems.preProductionStatus,
      }).from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .leftJoin(orderItemExpeditions, eq(orderItemExpeditions.orderItemId, orderItems.id))
        .where(eq(orderItems.id, input.orderItemId)).limit(1);
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Item do pedido não encontrado." });
      if (!isValidExpeditionToken(item.orderId, input.orderItemId, input.token)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este QR Code não é válido ou não está autorizado." });
      }
      if (await isExpeditionTokenExpired(input.token)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "❌ Este QR Code expirou pelo tempo limite de armazenamento na expedição. Solicite uma nova etiqueta ao administrador." });
      }
      const [operator] = await db.select({ id: adminAccounts.id, name: adminAccounts.name, sector: adminAccounts.expeditionSector, pinHash: adminAccounts.expeditionPinHash })
        .from(adminAccounts).where(and(eq(adminAccounts.id, input.operatorId), eq(adminAccounts.role, "production"), eq(adminAccounts.accountScope, "operator"), eq(adminAccounts.status, "active"))).limit(1);
      if (!operator?.pinHash || !isAllowedSector(operator.sector) || !await bcrypt.compare(input.pin, operator.pinHash)) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "PIN incorreto ou operador sem permissão para a expedição." });
      }
      if (item.orderStatus === "entregue" || item.orderStatus === "cancelado" || ["pronto_retirada", "em_transporte", "entregue"].includes(item.expeditionStatus ?? "")) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este QR Code não está mais ativo porque este item já avançou na expedição ou o pedido foi cancelado." });
      }
      if (input.status === "entregue" && (!input.deliveryProtocol?.responsibleName?.trim() || !input.deliveryProtocol.cpf?.trim() || (input.deliveryProtocol.pickupType === "terceiros" && !input.deliveryProtocol.relationship?.trim()))) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Preencha o protocolo de confirmação da entrega antes de concluir." });
      }
      if (!item.expeditionId && !READY_FOR_EXPEDITION_STATUSES.includes(item.preProductionStatus as typeof READY_FOR_EXPEDITION_STATUSES[number])) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este item ainda não foi liberado para expedição." });
      }

      const [currentOrder] = await db.select({ status: orders.status })
        .from(orders).where(eq(orders.id, item.orderId)).limit(1);
      if (!currentOrder) throw new TRPCError({ code: "NOT_FOUND", message: "Pedido não encontrado." });

      // O status macro representa o menor estágio compartilhado pelos itens.
      // Assim, entregar um item não pode exibir "Entregue" enquanto outro ainda
      // está em produção/expedição; a evolução global só ocorre quando todos
      // os itens alcançam a mesma etapa.
      const orderItemStatuses = await db.select({ itemId: orderItems.id, status: orderItemExpeditions.status })
        .from(orderItems)
        .leftJoin(orderItemExpeditions, eq(orderItemExpeditions.orderItemId, orderItems.id))
        .where(eq(orderItems.orderId, item.orderId));
      const requestedRank = input.status === "pronto_retirada" ? 1 : input.status === "em_transporte" ? 2 : 3;
      const itemRanks = orderItemStatuses.map(({ itemId, status }) => {
        if (itemId === item.id) return requestedRank;
        if (status === "entregue") return 3;
        if (status === "em_transporte") return 2;
        if (status === "pronto_retirada") return 1;
        return 0;
      });
      const allItemsAtRequestedStage = itemRanks.length > 0 && itemRanks.every((rank) => rank >= requestedRank);
      const nextOrderStatus = allItemsAtRequestedStage ? input.status : currentOrder.status;

      const now = new Date();
      await db.transaction(async (tx) => {
        await tx.insert(orderItemExpeditions).values({
          orderId: item.orderId,
          orderItemId: item.id,
          status: EXPEDITION_STATUS_BY_ORDER_STATUS[input.status],
          labelPrintCount: 0,
          deliveryProtocol: input.status === "entregue" && input.deliveryProtocol
            ? JSON.stringify({ ...input.deliveryProtocol, deliveredBy: operator.name })
            : null,
        } as any).onDuplicateKeyUpdate({
          set: {
            status: EXPEDITION_STATUS_BY_ORDER_STATUS[input.status],
            ...(input.status === "entregue" && input.deliveryProtocol
              ? { deliveryProtocol: JSON.stringify({ ...input.deliveryProtocol, deliveredBy: operator.name }) }
              : {}),
            updatedAt: now,
          } as any,
        });
        const orderUpdate: Record<string, unknown> = {
          status: nextOrderStatus as any,
          updatedAt: now,
        };
        if (allItemsAtRequestedStage) orderUpdate.productionStatus = null;
        await tx.update(orders).set(orderUpdate as any).where(eq(orders.id, item.orderId));
        await tx.insert(orderItemLogs).values({
          orderItemId: item.id,
          orderId: item.orderId,
          action: `Expedição: ${input.status === "pronto_retirada" ? "Pronto para Retirada" : input.status === "em_transporte" ? "Em Transporte" : "Entregue"}`,
          operatorName: operator.name,
          createdAt: Date.now(),
        } as any);
      });

      await recordProductionStatusHistory(
        item.orderId,
        currentOrder.status,
        input.status,
        operator,
        `Expedição atualizada pelo QR Code para o item ${item.productName ?? input.orderItemId}.`,
      );
      await db.insert(expeditionAuditLogs).values({ operatorId: operator.id, operatorName: operator.name, sector: operator.sector, action: `Status alterado para ${input.status}`, orderId: item.orderId, orderItemId: item.id });
      return { success: true, status: input.status, orderStatus: nextOrderStatus, allItemsAtRequestedStage };
    }),
});
