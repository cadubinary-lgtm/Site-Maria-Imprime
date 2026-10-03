import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, recordProductionStatusHistory } from "./db";
import { publicProcedure, router } from "./_core/trpc";
import { adminOrManusAuthProcedure } from "./routers-admin-auth";
import { orderItemExpeditions, orderItemLogs, orderItems, orders, storeSettings } from "../drizzle/schema";
import { createExpeditionToken, getExpeditionMobilePin, isValidExpeditionPin, isValidExpeditionToken } from "./expeditionSecurity";

const ACTIVE_EXPEDITION_STATUSES = ["aguardando_expedicao", "pronto_retirada", "em_transporte"] as const;
const EXPEDITION_STATUS_BY_ORDER_STATUS = {
  pronto_retirada: "pronto_retirada",
  em_transporte: "em_transporte",
  entregue: "entregue",
} as const;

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
  if (ctx.adminUser?.role !== "admin" && ctx.adminUser?.role !== "superadmin") {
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
    return { pin: await getExpeditionMobilePin() };
  }),

  updateMobileSettings: adminOrManusAuthProcedure
    .input(z.object({ pin: z.string().regex(/^\d{4}$/, "O PIN deve ter exatamente 4 dígitos.") }))
    .mutation(async ({ input, ctx }) => {
      requireExpeditionSettingsAdmin(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });
      await db.insert(storeSettings).values({ id: 1, expeditionMobilePin: input.pin } as any).onDuplicateKeyUpdate({
        set: { expeditionMobilePin: input.pin, updatedAt: new Date() } as any,
      });
      return { success: true, pin: input.pin };
    }),

  listReadyItems: adminOrManusAuthProcedure.query(async ({ ctx }) => {
    requireOperationalAccess(ctx);
    const db = await getDb();
    if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });

    return db
      .select({
        expeditionId: orderItemExpeditions.id,
        expeditionStatus: orderItemExpeditions.status,
        etiquetaImpressa: orderItemExpeditions.etiquetaImpressa,
        labelPrintCount: orderItemExpeditions.labelPrintCount,
        labelLastPrintedAt: orderItemExpeditions.labelLastPrintedAt,
        expeditionUpdatedAt: orderItemExpeditions.updatedAt,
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
        quantity: orderItems.quantity,
        customDimensions: orderItems.customDimensions,
        selectedAttributes: orderItems.selectedAttributes,
        variationSnapshot: orderItems.variationSnapshot,
        itemShippingLabel: orderItems.shippingLabel,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .leftJoin(orderItemExpeditions, eq(orderItemExpeditions.orderItemId, orderItems.id))
      .where(or(
        and(eq(orders.status, "em_producao"), eq(orders.productionStatus, "acabamento_finalizado")),
        inArray(orderItemExpeditions.status, ACTIVE_EXPEDITION_STATUSES),
      ))
      .orderBy(desc(orderItemExpeditions.updatedAt), desc(orders.updatedAt));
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
      const isLegacyReady = item.orderStatus === "em_producao" && item.productionStatus === "acabamento_finalizado";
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
      const isBlocked = item.orderStatus === "entregue" || item.orderStatus === "cancelado" || item.expeditionStatus === "entregue";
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
      })
        .from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .leftJoin(orderItemExpeditions, eq(orderItemExpeditions.orderItemId, orderItems.id))
        .where(eq(orderItems.id, input.orderItemId)).limit(1);
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Item de expedição não encontrado." });
      if (!item.expeditionId && !(item.orderStatus === "em_producao" && item.productionStatus === "acabamento_finalizado")) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este item ainda não foi liberado para expedição." });
      }
      const origin = new URL(input.origin);
      if (!['http:', 'https:'].includes(origin.protocol)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Origem inválida para o link da etiqueta." });
      }
      const token = createExpeditionToken(item.orderId, item.orderItemId);
      return { url: `${origin.origin}/expedicao/rastreio/${item.orderItemId}?token=${encodeURIComponent(token)}` };
    }),

  verifyTrackingPin: publicProcedure
    .input(z.object({ orderItemId: z.number().int().positive(), token: z.string().min(1), pin: z.string().regex(/^\d{4}$/) }))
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
      if (item.orderStatus === "entregue" || item.orderStatus === "cancelado" || item.expeditionStatus === "entregue") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este QR Code não está mais ativo porque o pedido já foi entregue ou cancelado." });
      }
      if (!(await isValidExpeditionPin(input.pin))) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "PIN incorreto. Digite o PIN de 4 dígitos do operador." });
      }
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
      }).from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .leftJoin(orderItemExpeditions, eq(orderItemExpeditions.orderItemId, orderItems.id))
        .where(eq(orderItems.id, input.orderItemId)).limit(1);
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Item do pedido não encontrado." });
      if (!item.expeditionId && !(item.orderStatus === "em_producao" && item.productionStatus === "acabamento_finalizado")) {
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
      }).from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .leftJoin(orderItemExpeditions, eq(orderItemExpeditions.orderItemId, orderItems.id))
        .where(inArray(orderItems.id, orderItemIds));

      if (items.length !== orderItemIds.length) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Um ou mais itens selecionados não foram encontrados." });
      }
      const unavailableItem = items.find((item) => !item.expeditionId && !(item.orderStatus === "em_producao" && item.productionStatus === "acabamento_finalizado"));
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
        }
      });
      return { success: true, printedCount: items.length };
    }),

  updateTrackingStatus: publicProcedure
    .input(z.object({
      orderItemId: z.number().int().positive(),
      status: z.enum(["pronto_retirada", "em_transporte", "entregue"]),
      token: z.string().min(1),
      pin: z.string().regex(/^\d{4}$/),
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
      }).from(orderItems)
        .innerJoin(orders, eq(orders.id, orderItems.orderId))
        .leftJoin(orderItemExpeditions, eq(orderItemExpeditions.orderItemId, orderItems.id))
        .where(eq(orderItems.id, input.orderItemId)).limit(1);
      if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Item do pedido não encontrado." });
      if (!isValidExpeditionToken(item.orderId, input.orderItemId, input.token)) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este QR Code não é válido ou não está autorizado." });
      }
      if (!(await isValidExpeditionPin(input.pin))) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "PIN incorreto. Digite o PIN de 4 dígitos do operador." });
      }
      if (item.orderStatus === "entregue" || item.orderStatus === "cancelado" || item.expeditionStatus === "entregue") {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este QR Code não está mais ativo porque o pedido já foi entregue ou cancelado." });
      }
      if (!item.expeditionId && !(item.orderStatus === "em_producao" && item.productionStatus === "acabamento_finalizado")) {
        throw new TRPCError({ code: "FORBIDDEN", message: "Este item ainda não foi liberado para expedição." });
      }

      const [currentOrder] = await db.select({ status: orders.status })
        .from(orders).where(eq(orders.id, item.orderId)).limit(1);
      if (!currentOrder) throw new TRPCError({ code: "NOT_FOUND", message: "Pedido não encontrado." });

      const operator = getOperator(ctx);
      const now = new Date();
      await db.transaction(async (tx) => {
        await tx.insert(orderItemExpeditions).values({
          orderId: item.orderId,
          orderItemId: item.id,
          status: EXPEDITION_STATUS_BY_ORDER_STATUS[input.status],
          labelPrintCount: 0,
        } as any).onDuplicateKeyUpdate({
          set: { status: EXPEDITION_STATUS_BY_ORDER_STATUS[input.status], updatedAt: now } as any,
        });
        await tx.update(orders).set({
          status: input.status as any,
          productionStatus: null,
          updatedAt: now,
        } as any).where(eq(orders.id, item.orderId));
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
      return { success: true, status: input.status };
    }),
});
