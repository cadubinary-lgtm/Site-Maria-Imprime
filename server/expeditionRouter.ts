import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, recordProductionStatusHistory } from "./db";
import { router } from "./_core/trpc";
import { adminOrManusAuthProcedure } from "./routers-admin-auth";
import { orderItemExpeditions, orderItemLogs, orderItems, orders } from "../drizzle/schema";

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

/**
 * Fila de itens finalizados. Inclui pedidos legados que ainda estejam na etapa
 * Acabamento Finalizado, mesmo antes da primeira impressão da etiqueta.
 */
export const expeditionRouter = router({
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

  updateTrackingStatus: adminOrManusAuthProcedure
    .input(z.object({
      orderItemId: z.number().int().positive(),
      status: z.enum(["pronto_retirada", "em_transporte", "entregue"]),
    }))
    .mutation(async ({ input, ctx }) => {
      requireOperationalAccess(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível" });

      const [item] = await db.select({
        id: orderItems.id,
        orderId: orderItems.orderId,
        productName: orderItems.productName,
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
