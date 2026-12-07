import { drizzle } from "drizzle-orm/mysql2";
import * as schema from "../drizzle/schema";
import { InsertUser, users, products, orders, orderItems, orderItemExpeditions, orderArtPreviews, orderStatusHistory, orderProductionStatusHistory, orderRefundAudits, cashFlowEntries, financialRecords, segments, categories, productCategories, variationTypes, variationOptions, productVariationOptionLinks, productVariationTypeOrders, orderItemVariations, fileChecks, customerAccounts } from "../drizzle/schema";
import { productSegments } from "../drizzle/schema";
import type { InsertVariationType, InsertVariationOption, InsertOrderItemVariation, InsertFileCheck } from "../drizzle/schema";
import type { InsertOrder } from "../drizzle/schema";
import { ENV } from './_core/env';
import { isNull, desc, eq, sql, asc, and, or, inArray, getTableColumns } from 'drizzle-orm';
import { calculatePixDiscountedPrice } from "./product-payment-pricing";

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL, { schema, mode: 'default' });
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

/**
 * Reserva um número público de O.S. sem depender do ID técnico do pedido.
 * A leitura e o incremento acontecem na mesma transação com lock de linha,
 * evitando números repetidos quando dois checkouts são confirmados juntos.
 */
export function formatOrderNumber(sequence: number): string {
  if (!Number.isInteger(sequence) || sequence < 1) throw new Error("A sequência da O.S. deve ser um inteiro positivo.");
  return `O.S. ${String(sequence).padStart(4, "0")}`;
}

export async function allocateNextOrderNumber(dbOverride?: any): Promise<string> {
  const db = dbOverride ?? await getDb();
  if (!db) throw new Error("Database not available");

  return db.transaction(async (tx: any) => {
    const [rows] = await tx.execute(sql`SELECT nextOsNumber FROM companySettings WHERE id = 1 FOR UPDATE`);
    const current = Number((rows as any[])?.[0]?.nextOsNumber ?? 1001);
    if (!Number.isInteger(current) || current < 1) {
      throw new Error("O contador de O.S. está inválido.");
    }
    await tx.execute(sql`UPDATE companySettings SET nextOsNumber = ${current + 1} WHERE id = 1`);
    return formatOrderNumber(current);
  });
}

/** Reserva um número público curto de orçamento sem alterar o ID técnico. */
export function formatQuotationNumber(sequence: number): string {
  if (!Number.isInteger(sequence) || sequence < 1) throw new Error("A sequência do orçamento deve ser um inteiro positivo.");
  return `ORC-${String(sequence).padStart(4, "0")}`;
}

export async function allocateNextQuotationNumber(dbOverride?: any): Promise<string> {
  const db = dbOverride ?? await getDb();
  if (!db) throw new Error("Database not available");

  return db.transaction(async (tx: any) => {
    const [rows] = await tx.execute(sql`SELECT nextQuotationNumber FROM companySettings WHERE id = 1 FOR UPDATE`);
    const current = Number((rows as any[])?.[0]?.nextQuotationNumber ?? 1001);
    if (!Number.isInteger(current) || current < 1) throw new Error("O contador de orçamento está inválido.");
    await tx.execute(sql`UPDATE companySettings SET nextQuotationNumber = ${current + 1} WHERE id = 1`);
    return formatQuotationNumber(current);
  });
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// Products queries
export async function getAllProducts() {
  const db = await getDb();
  if (!db) return [];

  const result = await db.select().from(products).where(eq(products.isActive, true)).orderBy(asc(products.displayOrder), asc(products.id)).limit(1000);
  return result;
}

export async function getAllProductsForAdmin() {
  const db = await getDb();
  if (!db) return [];

  const result = await db.select().from(products).orderBy(asc(products.displayOrder), asc(products.id)).limit(1000);
  return result;
}

export async function reorderProducts(productIds: number[], segmentId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  if (segmentId !== undefined) {
    await Promise.all(productIds.map((productId, index) =>
      db.update(productSegments).set({ position: index }).where(and(eq(productSegments.productId, productId), eq(productSegments.segmentId, segmentId)))
    ));
    return { success: true, productIds, segmentId };
  }
  await Promise.all(productIds.map((productId, index) =>
    db.update(products).set({ displayOrder: index }).where(eq(products.id, productId))
  ));
  return { success: true, productIds, segmentId: null };
}

export async function getProductsBySegment(segment: string) {
  const db = await getDb();
  if (!db) return [];

  const result = await db.select().from(products)
    .where(eq(products.segment, segment as any))
    .orderBy(asc(products.displayOrder), asc(products.id))
    .limit(100);
  return result;
}

export async function getProductIdsBySegmentId(segmentId: number): Promise<number[]> {
  const db = await getDb();
  if (!db) return [];
  const rows = await db.select({ productId: productSegments.productId })
    .from(productSegments)
    .where(eq(productSegments.segmentId, segmentId));
  return rows.map(r => r.productId);
}

export async function getProductById(id: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(products)
    .where(eq(products.id, id))
    .limit(1);
  return result[0];
}

export async function getProductByName(name: string) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.execute(
    sql`SELECT * FROM products WHERE name = ${name} LIMIT 1`
  ) as any;
  return result[0]?.[0];
}

export async function applyPixDiscountToProducts(discountPercent: number, productIds?: number[]) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");

  const normalizedPercent = Math.max(0, Math.min(99.99, Number(discountPercent)));
  const scope = productIds && productIds.length > 0
    ? inArray(products.id, productIds)
    : eq(products.isActive, true);
  const selectedProducts = await db.select().from(products).where(scope);

  const toNumber = (value: unknown) => Number.parseFloat(String(value ?? 0)) || 0;

  for (const product of selectedProducts) {
    const cardPrice = toNumber(product.cardPrice) || toNumber(product.price);
    const cardPricePerM2 = toNumber(product.cardPricePerM2) || toNumber(product.pricePerM2);
    const updateData: Record<string, number | null> = {
      pixPrice: calculatePixDiscountedPrice(cardPrice, normalizedPercent),
    };

    if (product.calculationType === "m2" || product.calculationType === "metro_linear") {
      updateData.pixPricePerM2 = calculatePixDiscountedPrice(cardPricePerM2, normalizedPercent);
    }

    await db.update(products).set(updateData as any).where(eq(products.id, product.id));
  }

  return { updatedCount: selectedProducts.length, discountPercent: normalizedPercent };
}

export async function removePixDiscountFromProducts(productIds?: number[]) {
  const db = await getDb();
  if (!db) throw new Error("Banco de dados indisponível");

  const scope = productIds && productIds.length > 0
    ? inArray(products.id, productIds)
    : eq(products.isActive, true);
  const selectedProducts = await db.select({ id: products.id }).from(products).where(scope);

  if (selectedProducts.length > 0) {
    await db.update(products)
      .set({ pixPrice: null, pixPricePerM2: null } as any)
      .where(scope);
  }

  return { updatedCount: selectedProducts.length };
}

// Segments queries
export async function getAllSegments() {
  const db = await getDb();
  if (!db) return [];

  const result = await db.select().from(segments).orderBy(asc(segments.position)).limit(100);
  return result;
}

export async function getSegmentBySlug(slug: string) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(segments)
    .where(eq(segments.slug, slug))
    .limit(1);
  return result[0];
}

export async function createSegment(name: string, icon: string, slug: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(segments).values({
    name,
    icon,
    slug,
  });
  
  // Retornar o segmento criado
  const created = await db.select().from(segments)
    .where(eq(segments.slug, slug))
    .limit(1);
  
  return created[0] || { name, icon, slug };
}

export async function updateSegment(id: number, name: string, icon: string, slug?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const updateData: Record<string, unknown> = { name, icon };
  if (slug) updateData.slug = slug;

  await db.update(segments)
    .set(updateData as any)
    .where(eq(segments.id, id));
  
  // Retornar o segmento atualizado
  const updated = await db.select().from(segments)
    .where(eq(segments.id, id))
    .limit(1);
  
  return updated[0] || { id, name, icon, slug };
}

export async function deleteSegment(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Buscar segmento antes de deletar
  const toDelete = await db.select().from(segments)
    .where(eq(segments.id, id))
    .limit(1);
  
  await db.delete(segments)
    .where(eq(segments.id, id));
  
  return toDelete[0] || { id };
}

export async function reorderSegment(id: number, direction: 'up' | 'down') {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Buscar todos os segmentos ordenados por position
  const allSegments = await db.select().from(segments).orderBy(asc(segments.position)).limit(100);
  
  const currentIndex = allSegments.findIndex(s => s.id === id);
  if (currentIndex === -1) throw new Error("Segmento não encontrado");
  
  const swapIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
  if (swapIndex < 0 || swapIndex >= allSegments.length) {
    return { success: false, message: 'Já está na posição limite' };
  }
  
  const current = allSegments[currentIndex];
  const swap = allSegments[swapIndex];
  
  // Trocar as posições
  await db.update(segments).set({ position: swap.position }).where(eq(segments.id, current.id));
  await db.update(segments).set({ position: current.position }).where(eq(segments.id, swap.id));
  
  return { success: true };
}

// Categories queries
export async function getCategoriesBySegment(segmentId: number) {
  const db = await getDb();
  if (!db) return [];

  const result = await db.select().from(categories)
    .where(eq(categories.segmentId, segmentId))
    .limit(100);
  return result;
}

export async function getProductsByCategory(categoryId: number) {
  const db = await getDb();
  if (!db) return [];

  const result = await db.select()
    .from(products)
    .innerJoin(productCategories, eq(products.id, productCategories.productId))
    .where(eq(productCategories.categoryId, categoryId))
    .limit(100);

  return result.map(row => row.products);
}

// Orders queries
export async function getOrdersByClient(clientId: number) {
  const db = await getDb();
  if (!db) return [];

  const result = await db.select().from(orders)
    .where(eq(orders.clientId, clientId))
    .limit(100);
  return result;
}

export async function getOrderById(id: number) {
  const db = await getDb();
  if (!db) return undefined;

  const result = await db.select().from(orders)
    .where(eq(orders.id, id))
    .limit(1);
  return result[0];
}

export type OrderWorkflow = "prepress" | "production";

export async function getAllOrders(options?: { sellerId?: number; directSite?: boolean; workflow?: OrderWorkflow }) {
  const db = await getDb();
  if (!db) return [];
  const workflowCondition = options?.workflow === "prepress"
    ? and(
        sql`${orders.status} NOT IN ('pronto_entrega', 'pronto_retirada', 'saiu_entrega', 'em_transporte', 'entregue', 'cancelado')`,
        or(
          inArray(orders.status, ["pagamento_aprovado", "pagamento_retirada", "analisando", "com_problemas"]),
          sql`EXISTS (
            SELECT 1 FROM orderItems workflow_items
            WHERE workflow_items.orderId = ${orders.id}
              AND (workflow_items.preProductionStatus IN ('aguardando_liberacao_comercial', 'liberado_analise', 'nova_arte_reenviada', 'ajustar_arte', 'com_problemas', 'arte_final_aprovada', 'em_producao', 'refazendo_material') OR workflow_items.correctionAction = 'rework')
          )`,
        ),
      )
    : options?.workflow === "production"
      ? and(
          // O pedido pode avançar macro para retirada/envio quando um item
          // termina, mas o item continua na Status de Produção até a
          // impressão da etiqueta. Só deve sair após Entregue/Cancelado.
          sql`${orders.status} NOT IN ('entregue', 'cancelado')`,
          or(
            sql`EXISTS (
              SELECT 1 FROM orderItems production_items
              WHERE production_items.orderId = ${orders.id}
                AND (
                  production_items.preProductionStatus IN ('em_producao', 'impresso', 'acabamento_finalizado')
                  OR (
                    production_items.preProductionStatus IN ('pronto_retirada', 'pronto_entrega')
                    AND NOT EXISTS (
                      SELECT 1 FROM orderItemExpeditions production_expedition
                      WHERE production_expedition.orderItemId = production_items.id
                        AND production_expedition.etiqueta_impressa = 1
                    )
                  )
                )
            )`,
          ),
        )
      : undefined;

  const [result, workflowItems] = await Promise.all([
    db
    .select({
      ...getTableColumns(orders),
      customerPriceTier: customerAccounts.priceTier,
    })
    .from(orders)
    .leftJoin(customerAccounts, eq(orders.customerId, customerAccounts.id))
    .where(and(
      options?.directSite
        ? and(isNull(orders.sellerId), isNull(orders.sellerName))
        : options?.sellerId !== undefined
          ? eq(orders.sellerId, options.sellerId)
          : undefined,
      workflowCondition,
    ))
    .limit(1000),
    db
      .select({
        orderId: orderItems.orderId,
        id: orderItems.id,
        productName: orderItems.productName,
        artFileUrl: orderItems.artFileUrl,
        artFileUrls: orderItems.artFileUrls,
        customDimensions: orderItems.customDimensions,
        variationSnapshot: orderItems.variationSnapshot,
        selectedAttributes: orderItems.selectedAttributes,
        quantity: orderItems.quantity,
        shippingLabel: orderItems.shippingLabel,
        shippingPrice: orderItems.shippingPrice,
        prazoName: orderItems.prazoName,
        forecastLabel: orderItems.forecastLabel,
        urgencyRate: orderItems.urgencyRate,
        urgencyMultiplier: orderItems.urgencyMultiplier,
        urgencyUnit: orderItems.urgencyUnit,
        urgencySurcharge: orderItems.urgencySurcharge,
        notes: orderItems.notes,
        preProductionStatus: orderItems.preProductionStatus,
        correctionAction: orderItems.correctionAction,
        reprintRequired: orderItems.reprintRequired,
        expeditionStatus: orderItemExpeditions.status,
        etiquetaImpressa: orderItemExpeditions.etiquetaImpressa,
        labelPrintCount: orderItemExpeditions.labelPrintCount,
      })
      .from(orderItems)
      .leftJoin(orderItemExpeditions, eq(orderItemExpeditions.orderItemId, orderItems.id)),
  ]);

  const approvedPreviewRows = result.length
    ? await db.select({
        orderItemId: orderArtPreviews.orderItemId,
        imageUrl: orderArtPreviews.imageUrl,
        status: orderArtPreviews.status,
        createdAt: orderArtPreviews.createdAt,
      })
        .from(orderArtPreviews)
        .where(and(
          inArray(orderArtPreviews.orderId, result.map((order) => order.id)),
          inArray(orderArtPreviews.status, ["arte_final_aprovada", "arte_final_aprovada_pelo_cliente", "aprovada", "approved"]),
        ))
        .orderBy(desc(orderArtPreviews.createdAt))
    : [];
  const approvedPreviewByItem = new Map<number, string>();
  for (const preview of approvedPreviewRows) {
    const itemId = Number(preview.orderItemId);
    if (Number.isFinite(itemId) && itemId > 0 && preview.imageUrl && !approvedPreviewByItem.has(itemId)) {
      approvedPreviewByItem.set(itemId, preview.imageUrl);
    }
  }
  const workflowItemsWithPreview = workflowItems.map((item) => ({
    ...item,
    approvedPreviewUrl: approvedPreviewByItem.get(Number(item.id)) ?? null,
    approvedArtPreviewUrl: approvedPreviewByItem.get(Number(item.id)) ?? null,
  }));
  const newArtByOrder = new Map<number, typeof workflowItems>();
  const approvedByOrder = new Map<number, typeof workflowItems>();
  const prepressItemsByOrder = new Map<number, typeof workflowItemsWithPreview>();
  for (const item of workflowItemsWithPreview) {
    const allItems = prepressItemsByOrder.get(item.orderId) ?? [];
    allItems.push(item);
    prepressItemsByOrder.set(item.orderId, allItems);
    if (item.preProductionStatus === "arte_final_aprovada") {
      const current = approvedByOrder.get(item.orderId) ?? [];
      current.push(item);
      approvedByOrder.set(item.orderId, current);
    }
    if (item.preProductionStatus === "nova_arte_reenviada") {
      const current = newArtByOrder.get(item.orderId) ?? [];
      current.push(item);
      newArtByOrder.set(item.orderId, current);
    }
  }
  return result.map((order) => ({
    ...order,
    prepressItems: prepressItemsByOrder.get(order.id) ?? [],
    newArtReceivedItems: newArtByOrder.get(order.id) ?? [],
    hasNewArtReceived: newArtByOrder.has(order.id),
    approvedItems: approvedByOrder.get(order.id) ?? [],
    hasApprovedItem: approvedByOrder.has(order.id),
  }));
}

export async function createOrder(order: InsertOrder) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(orders).values({
    ...order,
    orderNumber: await allocateNextOrderNumber(db),
  });
  return result;
}

type ProductionHistoryActor = { id?: number | null; name?: string | null };
export type DeliveryProtocol = {
  pickupType: "cliente" | "terceiros";
  responsibleName: string;
  cpf: string;
  relationship?: string;
  deliveredAt: string;
  deliveredBy?: string;
};

export const PRODUCTION_TERMINAL_ORDER_STATUSES = new Set([
  "pronto_entrega",
  "pronto_retirada",
  "entregue",
  "cancelado",
]);

export async function recordProductionStatusHistory(
  orderId: number,
  previousStatus: string | null,
  newStatus: string,
  actor?: ProductionHistoryActor,
  notes?: string,
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  await db.insert(orderProductionStatusHistory).values({
    orderId,
    previousStatus,
    newStatus,
    changedBy: actor?.id ?? null,
    changedByName: actor?.name ?? "Sistema",
    notes: notes ?? null,
  } as any);
}

export type RefundDetails = {
  refundMethod: "pix" | "cartao_credito" | "dinheiro" | "credito_loja";
  transactionCode: string;
  reason: string;
};

export async function updateOrderStatus(orderId: number, status: string, notes?: string, actor?: ProductionHistoryActor, deliveryProtocol?: DeliveryProtocol, refundDetails?: RefundDetails) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // "Liberado para análise" é somente um gatilho de interface; o status
  // persistido e todo o fluxo posterior devem usar o status canônico.
  const requestedStatus = status === "liberado_para_analise" ? "analisando" : status;
  // Buscar status atual + dados do pedido para notificação
  const currentOrderRows = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  const currentOrder = currentOrderRows[0] ?? null;
  if (status === "cancelado" && (!refundDetails?.transactionCode?.trim() || !refundDetails.reason?.trim())) {
    throw new Error("Forma de devolução, código da transação e motivo são obrigatórios para cancelar o pedido.");
  }
  const previousStatus = currentOrder?.status ?? null;
  const productionItemRows = await db.select({ preProductionStatus: orderItems.preProductionStatus })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));
  const hasItemOutsideProduction = productionItemRows.some((item) => !["em_producao", "impresso", "acabamento_finalizado"].includes(item.preProductionStatus ?? ""));
  const blockedProductionTransition = requestedStatus === "em_producao" && hasItemOutsideProduction;
  const persistedStatus = blockedProductionTransition ? "analisando" : requestedStatus;
  if (persistedStatus === "entregue" && (!deliveryProtocol || !deliveryProtocol.responsibleName?.trim() || !deliveryProtocol.cpf?.trim() || (deliveryProtocol.pickupType === "terceiros" && !deliveryProtocol.relationship?.trim()))) {
    throw new Error("A confirmação de entrega exige tipo de retirada, nome, CPF e relação quando for retirada por terceiros.");
  }
  const enteredProduction = persistedStatus === "em_producao" && previousStatus !== "em_producao";
  const exitedProduction = Boolean(previousStatus === "em_producao" && PRODUCTION_TERMINAL_ORDER_STATUSES.has(persistedStatus));
  const isNewOrderStatus = persistedStatus === "pagamento_aprovado" || persistedStatus === "pagamento_retirada";
  // Atualizar status do pedido
  await db.update(orders)
    .set({
      status: persistedStatus as any,
      ...(isNewOrderStatus ? { preProductionStatus: "aguardando_liberacao_comercial" } : {}),
      ...(persistedStatus === "analisando" ? { preProductionStatus: "liberado_analise" } : {}),
      ...(enteredProduction ? { productionStatus: "pendente" } : {}),
      ...(exitedProduction ? { productionStatus: null } : {}),
      ...(persistedStatus === "entregue" ? { deliveryProtocol: JSON.stringify({ ...deliveryProtocol, deliveredAt: new Date().toISOString(), deliveredBy: actor?.name?.trim() || "Sistema" }) } : {}),
      updatedAt: new Date(),
    } as any)
    .where(eq(orders.id, orderId));
  if (isNewOrderStatus) {
    await db.update(orderItems)
      .set({ preProductionStatus: "aguardando_liberacao_comercial" } as any)
      .where(eq(orderItems.orderId, orderId));
  } else if (persistedStatus === "analisando" && previousStatus !== "analisando" && !blockedProductionTransition) {
    // A Pré-Impressão só pode ser liberada quando o pedido está em Analisando.
    await db.update(orderItems)
      .set({ preProductionStatus: "liberado_analise" } as any)
      .where(eq(orderItems.orderId, orderId));
  } else if (["pronto_entrega", "pronto_retirada", "saiu_entrega", "em_transporte", "entregue"].includes(persistedStatus)) {
    // Etapas finais são do pedido inteiro: os cards individuais precisam refletir
    // a mesma etapa no detalhe, sem deixar um item congelado em "Em Produção".
    await db.update(orderItems)
      .set({ preProductionStatus: persistedStatus } as any)
      .where(eq(orderItems.orderId, orderId));
  }
  // Registrar no histórico
  await db.insert(orderStatusHistory).values({
    orderId,
    previousStatus: previousStatus as any,
    newStatus: persistedStatus as any,
    notes: notes ?? `Status alterado para ${persistedStatus}`,
  });
  if (persistedStatus === "cancelado") {
    const refundAmount = Number((currentOrder as any)?.totalPrice ?? (currentOrder as any)?.total ?? 0);
    const refundDescription = `Estorno do pedido ${(currentOrder as any)?.orderNumber ?? orderId} via ${refundDetails?.refundMethod ?? "não informado"}. Código: ${refundDetails?.transactionCode ?? "não informado"}. Motivo: ${refundDetails?.reason ?? "não informado"}`;
    if (refundDetails) {
      await db.insert(orderRefundAudits).values({
        orderId,
        refundMethod: refundDetails.refundMethod,
        transactionCode: refundDetails.transactionCode.trim(),
        reason: refundDetails.reason.trim(),
        amount: refundAmount.toFixed(2),
        createdBy: actor?.id ?? null,
        createdByName: actor?.name ?? "Sistema",
      });
      await db.insert(cashFlowEntries).values({
        entryType: "expense",
        category: "Estorno / Cancelamento",
        description: refundDescription,
        amount: refundAmount.toFixed(2),
        entryDate: Date.now(),
        referenceId: orderId,
        referenceType: "pedido_estorno",
        paymentMethod: refundDetails.refundMethod,
        createdBy: actor?.id ?? null,
      });
      await db.insert(financialRecords).values({
        orderId,
        type: "devolucao",
        amount: refundAmount.toFixed(2),
        description: refundDescription,
        paymentMethod: refundDetails.refundMethod === "credito_loja" ? null : refundDetails.refundMethod,
        status: "concluido",
        recordedBy: actor?.id ?? null,
      } as any);
    }
    try {
      const { reconcileSellerCommissionForOrder } = await import("./sellerCommissionService");
      await reconcileSellerCommissionForOrder(orderId);
    } catch (error) {
      console.error("[COMISSOES] Não foi possível cancelar a comissão do pedido:", error);
    }
  }
  if (enteredProduction) {
    await recordProductionStatusHistory(
      orderId,
      null,
      "pendente",
      actor,
      "Entrada automática no Status de Produção ao iniciar Em Produção.",
    );
  } else if (exitedProduction) {
    await recordProductionStatusHistory(
      orderId,
      (currentOrder as any)?.productionStatus ?? "pendente",
      "encerrado",
      actor,
      `Status de Produção removido ao mudar o pedido para ${persistedStatus}.`,
    );
  }
  // Enviar notificação por e-mail ao cliente (não bloqueia o fluxo)
  if (currentOrder) {
    try {
      const { sendOrderStatusUpdateEmail, sendOrderRefundEmail } = await import("./emailService");
      const statusLabels: Record<string, string> = {
        pagamento_aprovado: "Pagamento Aprovado ✅",
        pagamento_retirada: "Aguardando Pagamento na Retirada 🏪",
        analisando: "Analisando 🔍",
        com_problemas: "Pedido com Problemas ⚠️",
        em_producao: "Em Produção 🚧",
        pronto_entrega: "Pronto para Entrega 📦",
        pronto_retirada: "Pronto para Retirada 🏪",
        saiu_entrega: "Saiu para Entrega 🚚",
        em_transporte: "Em Transporte 🚚",
        entregue: "Entregue com Sucesso 🎉",
        cancelado: "Pedido Cancelado ❌",
      };
      const statusLabel = statusLabels[persistedStatus] ?? persistedStatus;
      // Buscar e-mail do cliente
      let emailTo: string | null = (currentOrder as any).guestEmail ?? null;
      let firstName = ((currentOrder as any).guestName ?? "Cliente").split(" ")[0];
      if (!emailTo && (currentOrder as any).customerId) {
        const [ca] = await db.select({ email: customerAccounts.email, firstName: customerAccounts.firstName })
          .from(customerAccounts)
          .where(eq(customerAccounts.id, (currentOrder as any).customerId))
          .limit(1);
        if (ca?.email) {
          emailTo = ca.email;
          firstName = ca.firstName || firstName;
        }
      }
      if (emailTo) {
        const orderNumber = (currentOrder as any).orderNumber ?? String(orderId);
        const guestToken = (currentOrder as any).guestToken;
        const SITE_URL = process.env.VITE_SITE_URL || "https://graficaapp-uwgro8uv.manus.space";
        const trackUrl = guestToken
          ? `${SITE_URL}/pedido/acompanhar/${guestToken}`
          : `${SITE_URL}/pedido/${orderId}`;
        if (persistedStatus === "cancelado" && refundDetails) {
          const refundMethodLabels: Record<RefundDetails["refundMethod"], string> = {
            pix: "Pix",
            cartao_credito: "Estorno no Cartão de Crédito",
            dinheiro: "Dinheiro",
            credito_loja: "Crédito na Loja",
          };
          await sendOrderRefundEmail(
            emailTo,
            firstName,
            orderNumber,
            Number((currentOrder as any)?.totalPrice ?? (currentOrder as any)?.total ?? 0).toFixed(2).replace(".", ","),
            refundMethodLabels[refundDetails.refundMethod],
            refundDetails.transactionCode.trim(),
            trackUrl,
          );
        } else {
          await sendOrderStatusUpdateEmail(emailTo, firstName, orderNumber, statusLabel, trackUrl);
        }
        console.log(`[STATUS] E-mail de status enviado para ${emailTo}: ${statusLabel}`);
      }
    } catch (e) {
      console.error("[STATUS] Erro ao enviar e-mail de status:", e);
    }
  }
  return { success: true, orderId, newStatus: persistedStatus };
}

// Variation Types queries
// Produtos apontam diretamente para opções globais. Nunca há cópia de texto ou de preço.
export async function getProductVariationConfiguration(productId: number) {
  const db = await getDb();
  if (!db) return [];

  const rows = await db.select({
    link: getTableColumns(productVariationOptionLinks),
    type: getTableColumns(variationTypes),
    option: getTableColumns(variationOptions),
  })
    .from(productVariationOptionLinks)
    .innerJoin(variationOptions, eq(productVariationOptionLinks.variationOptionId, variationOptions.id))
    .innerJoin(variationTypes, eq(variationOptions.variationTypeId, variationTypes.id))
    .where(and(
      eq(productVariationOptionLinks.productId, productId),
      isNull(variationTypes.productId),
    ))
    .orderBy(asc(variationTypes.order), asc(variationTypes.id), asc(variationOptions.order), asc(variationOptions.id));

  const typeOrders = await db.select({
    variationTypeId: productVariationTypeOrders.variationTypeId,
    position: productVariationTypeOrders.position,
  })
    .from(productVariationTypeOrders)
    .where(eq(productVariationTypeOrders.productId, productId));
  const typePositionById = new Map(typeOrders.map((row) => [row.variationTypeId, row.position]));

  const types = new Map<number, any>();
  const defaultTypePositionById = new Map<number, number>();
  const optionPositionByType = new Map<number, Map<number, number>>();
  for (const row of rows) {
    const current = types.get(row.type.id) ?? { ...row.type, options: [] };
    current.options.push(row.option);
    types.set(row.type.id, current);
    if (!defaultTypePositionById.has(row.type.id)) defaultTypePositionById.set(row.type.id, row.type.order);
    const optionPositions = optionPositionByType.get(row.type.id) ?? new Map<number, number>();
    optionPositions.set(row.option.id, row.link.position);
    optionPositionByType.set(row.type.id, optionPositions);
  }
  return Array.from(types.values())
    .sort((first, second) => (
      (typePositionById.get(first.id) ?? defaultTypePositionById.get(first.id) ?? Number.MAX_SAFE_INTEGER) -
      (typePositionById.get(second.id) ?? defaultTypePositionById.get(second.id) ?? Number.MAX_SAFE_INTEGER)
    ) || first.id - second.id)
    .map((type) => ({
      ...type,
      options: type.options.sort((first: any, second: any) => (
        (optionPositionByType.get(type.id)?.get(first.id) ?? Number.MAX_SAFE_INTEGER) -
        (optionPositionByType.get(type.id)?.get(second.id) ?? Number.MAX_SAFE_INTEGER)
      ) || first.id - second.id),
    }));
}

export async function getVariationTypesByProduct(productId: number) {
  const configured = await getProductVariationConfiguration(productId);
  return configured.map(({ options: _options, ...type }) => type);
}

export async function getProductVariationOptionIds(productId: number) {
  const db = await getDb();
  if (!db) return [];
  const links = await db.select({ optionId: productVariationOptionLinks.variationOptionId })
    .from(productVariationOptionLinks)
    .where(eq(productVariationOptionLinks.productId, productId))
    .orderBy(asc(productVariationOptionLinks.position), asc(productVariationOptionLinks.variationOptionId));
  return links.map((link) => link.optionId);
}

export async function reorderProductVariationGroups(productId: number, variationTypeIds: number[]) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const uniqueTypeIds = Array.from(new Set(variationTypeIds));
  await db.transaction(async (tx: any) => {
    const [product] = await tx.select({ id: products.id })
      .from(products)
      .where(eq(products.id, productId))
      .limit(1);
    if (!product) throw new Error("Produto não encontrado.");

    if (uniqueTypeIds.length > 0) {
      const validTypes = await tx.select({ id: variationTypes.id })
        .from(variationTypes)
        .where(and(inArray(variationTypes.id, uniqueTypeIds), isNull(variationTypes.productId)));
      if (validTypes.length !== uniqueTypeIds.length) {
        throw new Error("Um ou mais grupos de variação são inválidos.");
      }
    }

    await tx.delete(productVariationTypeOrders)
      .where(eq(productVariationTypeOrders.productId, productId));
    if (uniqueTypeIds.length > 0) {
      await tx.insert(productVariationTypeOrders).values(
        uniqueTypeIds.map((variationTypeId, position) => ({ productId, variationTypeId, position })),
      );
    }
  });

  return { success: true, productId, variationTypeIds: uniqueTypeIds };
}

export async function reorderProductVariationOptions(productId: number, variationTypeId: number, optionIds: number[]) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const uniqueOptionIds = Array.from(new Set(optionIds));
  await db.transaction(async (tx: any) => {
    const linkedOptions = await tx.select({
      linkId: productVariationOptionLinks.id,
      optionId: productVariationOptionLinks.variationOptionId,
    })
      .from(productVariationOptionLinks)
      .innerJoin(variationOptions, eq(productVariationOptionLinks.variationOptionId, variationOptions.id))
      .innerJoin(variationTypes, eq(variationOptions.variationTypeId, variationTypes.id))
      .where(and(
        eq(productVariationOptionLinks.productId, productId),
        eq(productVariationOptionLinks.variationTypeId, variationTypeId),
        isNull(variationTypes.productId),
      ));
    const linkedIds = linkedOptions.map((row: { optionId: number }) => row.optionId);
    if (linkedIds.length !== uniqueOptionIds.length || linkedIds.some((optionId: number) => !uniqueOptionIds.includes(optionId))) {
      throw new Error("A ordem recebida não corresponde às opções ativas do produto.");
    }

    const linkIdByOptionId = new Map(linkedOptions.map((row: { linkId: number; optionId: number }) => [row.optionId, row.linkId]));
    const positionUpdates = uniqueOptionIds.map((optionId, position) => {
      const linkId = linkIdByOptionId.get(optionId) as number | undefined;
      if (!linkId) throw new Error("Não foi possível localizar o vínculo da opção.");
      return tx.update(productVariationOptionLinks)
        .set({ position })
        .where(eq(productVariationOptionLinks.id, linkId));
    });
    await Promise.all(positionUpdates);
  });

  return { success: true, productId, variationTypeId, optionIds: uniqueOptionIds };
}

export async function removeProductVariationOptionLink(productId: number, variationTypeId: number, optionId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return await db.transaction(async (tx: any) => {
    const [validOption] = await tx.select({ id: variationOptions.id })
      .from(variationOptions)
      .where(and(
        eq(variationOptions.id, optionId),
        eq(variationOptions.variationTypeId, variationTypeId),
      ))
      .limit(1);
    if (!validOption) {
      throw new Error("A opção informada não pertence ao grupo de variação selecionado.");
    }

    const [link] = await tx.select({ id: productVariationOptionLinks.id })
      .from(productVariationOptionLinks)
      .where(and(
        eq(productVariationOptionLinks.productId, productId),
        eq(productVariationOptionLinks.variationTypeId, variationTypeId),
        eq(productVariationOptionLinks.variationOptionId, optionId),
      ))
      .limit(1);
    if (!link) {
      throw new Error("Esta opção já não está vinculada ao produto selecionado.");
    }

    await tx.delete(productVariationOptionLinks).where(eq(productVariationOptionLinks.id, link.id));

    const remainingLinks = await tx.select({ optionId: productVariationOptionLinks.variationOptionId })
      .from(productVariationOptionLinks)
      .where(eq(productVariationOptionLinks.productId, productId));

    return {
      success: true,
      productId,
      variationTypeId,
      deletedOptionId: optionId,
      remainingOptionIds: remainingLinks.map((remainingLink: { optionId: number }) => remainingLink.optionId),
    };
  });
}
export async function setProductVariationOptionLink(productId: number, variationTypeId: number, optionId: number, checked: boolean) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return await db.transaction(async (tx: any) => {
    const [validOption] = await tx.select({ id: variationOptions.id })
      .from(variationOptions)
      .innerJoin(variationTypes, eq(variationOptions.variationTypeId, variationTypes.id))
      .where(and(
        eq(variationOptions.id, optionId),
        eq(variationOptions.variationTypeId, variationTypeId),
        isNull(variationTypes.productId),
      ))
      .limit(1);
    if (!validOption) {
      throw new Error("A opção informada não pertence a um grupo global válido.");
    }

    const [existingLink] = await tx.select({ id: productVariationOptionLinks.id })
      .from(productVariationOptionLinks)
      .where(and(
        eq(productVariationOptionLinks.productId, productId),
        eq(productVariationOptionLinks.variationTypeId, variationTypeId),
        eq(productVariationOptionLinks.variationOptionId, optionId),
      ))
      .limit(1);

    if (checked && !existingLink) {
      const [lastPosition] = await tx.select({ position: productVariationOptionLinks.position })
        .from(productVariationOptionLinks)
        .where(and(
          eq(productVariationOptionLinks.productId, productId),
          eq(productVariationOptionLinks.variationTypeId, variationTypeId),
        ))
        .orderBy(desc(productVariationOptionLinks.position))
        .limit(1);
      await tx.insert(productVariationOptionLinks).values({
        productId,
        variationTypeId,
        variationOptionId: optionId,
        position: (lastPosition?.position ?? -1) + 1,
      });
    } else if (!checked && existingLink) {
      await tx.delete(productVariationOptionLinks).where(eq(productVariationOptionLinks.id, existingLink.id));
    }

    const remainingLinks = await tx.select({ optionId: productVariationOptionLinks.variationOptionId })
      .from(productVariationOptionLinks)
      .where(eq(productVariationOptionLinks.productId, productId));

    return {
      success: true,
      productId,
      variationTypeId,
      optionId,
      checked,
      remainingOptionIds: remainingLinks.map((remainingLink: { optionId: number }) => remainingLink.optionId),
    };
  });
}
export async function replaceProductVariationOptionLinks(productId: number, optionIds: number[]) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const uniqueOptionIds = Array.from(new Set(optionIds));
  await db.transaction(async (tx: any) => {
    let eligibleOptions: { id: number; variationTypeId: number }[] = [];
    if (uniqueOptionIds.length > 0) {
      eligibleOptions = await tx.select({ id: variationOptions.id, variationTypeId: variationOptions.variationTypeId })
        .from(variationOptions)
        .innerJoin(variationTypes, eq(variationOptions.variationTypeId, variationTypes.id))
        .where(and(
          inArray(variationOptions.id, uniqueOptionIds),
          isNull(variationTypes.productId),
        ));
      if (eligibleOptions.length !== uniqueOptionIds.length) {
        throw new Error("Uma ou mais opções de variação são inválidas ou não são globais.");
      }
    }

    await tx.delete(productVariationOptionLinks)
      .where(eq(productVariationOptionLinks.productId, productId));

    if (uniqueOptionIds.length > 0) {
      const positionsByType = new Map<number, number>();
      await tx.insert(productVariationOptionLinks).values(
        eligibleOptions.map((option: { id: number; variationTypeId: number }) => {
          const position = positionsByType.get(option.variationTypeId) ?? 0;
          positionsByType.set(option.variationTypeId, position + 1);
          return {
            productId,
            variationTypeId: option.variationTypeId,
            variationOptionId: option.id,
            position,
          };
        }),
      );
    }
  });

  return { success: true, productId, optionIds: uniqueOptionIds };
}

export async function copyProductVariationOptionLinks(sourceProductId: number, targetProductIds: number[]) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const uniqueTargetIds = Array.from(new Set(targetProductIds))
    .filter((targetProductId) => targetProductId !== sourceProductId);

  if (uniqueTargetIds.length === 0) {
    throw new Error("Selecione ao menos um produto de destino diferente do produto de origem.");
  }

  await db.transaction(async (tx: any) => {
    const [sourceProduct] = await tx.select({ id: products.id })
      .from(products)
      .where(eq(products.id, sourceProductId))
      .limit(1);
    if (!sourceProduct) {
      throw new Error("Produto de origem não encontrado.");
    }

    const targets = await tx.select({ id: products.id })
      .from(products)
      .where(inArray(products.id, uniqueTargetIds));
    if (targets.length !== uniqueTargetIds.length) {
      throw new Error("Um ou mais produtos de destino não foram encontrados.");
    }

    const sourceLinks = await tx.select({
      variationTypeId: productVariationOptionLinks.variationTypeId,
      variationOptionId: productVariationOptionLinks.variationOptionId,
      position: productVariationOptionLinks.position,
    })
      .from(productVariationOptionLinks)
      .where(eq(productVariationOptionLinks.productId, sourceProductId));
    const sourceTypeOrders = await tx.select({
      variationTypeId: productVariationTypeOrders.variationTypeId,
      position: productVariationTypeOrders.position,
    })
      .from(productVariationTypeOrders)
      .where(eq(productVariationTypeOrders.productId, sourceProductId));

    await tx.delete(productVariationOptionLinks)
      .where(inArray(productVariationOptionLinks.productId, uniqueTargetIds));
    await tx.delete(productVariationTypeOrders)
      .where(inArray(productVariationTypeOrders.productId, uniqueTargetIds));

    if (sourceLinks.length > 0) {
      await tx.insert(productVariationOptionLinks).values(
        uniqueTargetIds.flatMap((productId) =>
          sourceLinks.map((link: { variationTypeId: number; variationOptionId: number; position: number }) => ({
            productId,
            variationTypeId: link.variationTypeId,
            variationOptionId: link.variationOptionId,
            position: link.position,
          })),
        ),
      );
    }
    if (sourceTypeOrders.length > 0) {
      await tx.insert(productVariationTypeOrders).values(
        uniqueTargetIds.flatMap((productId) =>
          sourceTypeOrders.map((order: { variationTypeId: number; position: number }) => ({
            productId,
            variationTypeId: order.variationTypeId,
            position: order.position,
          })),
        ),
      );
    }
  });

  return {
    success: true,
    sourceProductId,
    targetProductIds: uniqueTargetIds,
    copiedTo: uniqueTargetIds.length,
  };
}

// Variações globais filtradas por scope (null = comunicação visual, "offset" = offset)
export async function getGlobalVariationTypesByScope(scope: string | null) {
  const db = await getDb();
  if (!db) return [];
  const whereClause = scope === null
    ? and(isNull(variationTypes.productId), isNull(variationTypes.scope))
    : and(isNull(variationTypes.productId), eq(variationTypes.scope as any, scope));
  const result = await db.select().from(variationTypes)
    .where(whereClause)
    .orderBy(variationTypes.order);
  return result;
}

export async function createVariationTypeWithScope(data: any, scope: string | null) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(variationTypes).values({ ...data, scope } as any);
  return result;
}

export async function getGlobalVariationTypes() {
  const db = await getDb();
  if (!db) return [];
  
  const result = await db.select().from(variationTypes)
    .where(isNull(variationTypes.productId))
    .orderBy(variationTypes.order);
  return result;
}

/** Evita uma consulta separada para cada tipo ao abrir Gerenciar Variações. */
export async function getGlobalVariationTypesWithOptions() {
  const db = await getDb();
  if (!db) return [];

  const rows = await db.select({
    type: getTableColumns(variationTypes),
    option: getTableColumns(variationOptions),
  })
    .from(variationTypes)
    .leftJoin(variationOptions, eq(variationOptions.variationTypeId, variationTypes.id))
    .where(isNull(variationTypes.productId))
    .orderBy(asc(variationTypes.order), asc(variationTypes.id), asc(variationOptions.order), asc(variationOptions.id));

  const grouped = new Map<number, any>();
  for (const row of rows) {
    const current = grouped.get(row.type.id) ?? { ...row.type, options: [] };
    if (row.option?.id != null) current.options.push(row.option);
    grouped.set(row.type.id, current);
  }
  return Array.from(grouped.values());
}

export async function linkGlobalVariationToProduct(globalVariationId: number, productId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  // Get the global variation
  const globalVariation = await db.select().from(variationTypes)
    .where(eq(variationTypes.id, globalVariationId))
    .limit(1);
  
  if (globalVariation.length === 0) {
    throw new Error("Global variation not found");
  }
  
  // Compatibilidade com o endpoint legado: adiciona todas as opções por ID,
  // sem duplicar o tipo nem qualquer texto de opção para o produto.
  const options = await db.select().from(variationOptions)
    .where(eq(variationOptions.variationTypeId, globalVariationId))
    .orderBy(asc(variationOptions.order), asc(variationOptions.id));

  const currentOptionIds = await getProductVariationOptionIds(productId);
  const nextOptionIds = Array.from(new Set([...currentOptionIds, ...options.map((option) => option.id)]));
  await replaceProductVariationOptionLinks(productId, nextOptionIds);

  return { success: true, variationId: globalVariationId, linkedOptionIds: options.map((option) => option.id) };
}

export async function createVariationType(data: InsertVariationType) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(variationTypes).values(data);
  return result;
}

// Delivery Options queries will be added after schema is properly loaded

export async function getVariationOptionsByType(typeId: number) {
  const db = await getDb();
  if (!db) return [];
  
  const result = await db.select().from(variationOptions)
    .where(eq(variationOptions.variationTypeId, typeId))
    .orderBy(asc(variationOptions.order), asc(variationOptions.id));
  return result;
}

export async function reorderVariationOptions(updates: { id: number; order: number }[]) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await Promise.all(
    updates.map(({ id, order }) =>
      db.update(variationOptions).set({ order }).where(eq(variationOptions.id, id))
    )
  );
}

export async function createVariationOption(data: InsertVariationOption) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(variationOptions).values(data);
  return result;
}

// Order Item Variations queries
export async function getOrderItemVariations(orderItemId: number) {
  const db = await getDb();
  if (!db) return [];
  
  const result = await db.select()
    .from(orderItemVariations)
    .innerJoin(variationOptions, eq(orderItemVariations.variationOptionId, variationOptions.id))
    .where(eq(orderItemVariations.orderItemId, orderItemId));
  
  return result.map(row => ({
    variation: row.orderItemVariations,
    option: row.variationOptions,
  }));
}

export async function updateVariationOption(id: number, data: Partial<InsertVariationOption>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.update(variationOptions)
    .set(data)
    .where(eq(variationOptions.id, id));
  return result;
}

export async function deleteVariationOption(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  // Remove vínculos atuais de produtos. A FK também protege este fluxo no banco.
  await db.delete(productVariationOptionLinks)
    .where(eq(productVariationOptionLinks.variationOptionId, id));

  // Delete order item variations first (cascade)
  await db.delete(orderItemVariations)
    .where(eq(orderItemVariations.variationOptionId, id));
  
  // Then delete the option
  const result = await db.delete(variationOptions)
    .where(eq(variationOptions.id, id));
  return result;
}

export async function deleteVariationType(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  // Get all options for this type
  const options = await db.select().from(variationOptions)
    .where(eq(variationOptions.variationTypeId, id));
  
  // Delete order item variations for all options
  for (const option of options) {
    await db.delete(orderItemVariations)
      .where(eq(orderItemVariations.variationOptionId, option.id));
  }
  
  // Delete all options
  await db.delete(variationOptions)
    .where(eq(variationOptions.variationTypeId, id));
  
  // Delete the type
  const result = await db.delete(variationTypes)
    .where(eq(variationTypes.id, id));
  return result;
}

/**
 * Sincroniza o nome de uma variação global para todas as cópias vinculadas.
 * Chamada após editar o nome de uma variação global.
 */
export async function syncGlobalVariationName(globalVariationId: number, newName: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Atualizar o nome em todas as cópias vinculadas
  await db.update(variationTypes)
    .set({ name: newName, updatedAt: new Date() })
    .where(eq(variationTypes.globalVariationId, globalVariationId));

  return { success: true };
}

/**
 * Sincroniza as opções de uma variação global para todas as cópias vinculadas (globalVariationId).
 * Chamada após criar, editar ou excluir uma opção na variação global.
 */
export async function syncGlobalVariationOptions(globalVariationId: number) {
  // Opções globais são referenciadas diretamente: nome, preço e ordem já ficam
  // disponíveis a todos os produtos vinculados, sem operação de cópia.
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const links = await db.select({ productId: productVariationOptionLinks.productId })
    .from(productVariationOptionLinks)
    .innerJoin(variationOptions, eq(productVariationOptionLinks.variationOptionId, variationOptions.id))
    .where(eq(variationOptions.variationTypeId, globalVariationId));
  return { synced: new Set(links.map((link) => link.productId)).size };
}

export async function updateVariationType(id: number, data: Partial<InsertVariationType>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.update(variationTypes)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(variationTypes.id, id));
  return result;
}

export async function getProductsUsingVariationType(variationTypeId: number) {
  const db = await getDb();
  if (!db) return [];
  
  const result = await db.select({ productId: variationTypes.productId })
    .from(variationTypes)
    .where(eq(variationTypes.id, variationTypeId));
  
  return result;
}

// Order Item Variations queries
export async function addOrderItemVariation(data: InsertOrderItemVariation) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(orderItemVariations).values(data);
  return result;
}

// File Checks queries
export async function createFileCheck(data: InsertFileCheck) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.insert(fileChecks).values(data);
  return result;
}

export async function getFileCheckByOrderItem(orderItemId: number) {
  const db = await getDb();
  if (!db) return undefined;
  
  const result = await db.select().from(fileChecks)
    .where(eq(fileChecks.orderItemId, orderItemId))
    .limit(1);
  
  return result[0];
}

export async function updateFileCheckStatus(fileCheckId: number, status: string, issues?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  const result = await db.update(fileChecks)
    .set({ 
      status: status as any, 
      issues: issues || null,
      checkedAt: new Date(),
    })
    .where(eq(fileChecks.id, fileCheckId));
  
  return result;
}

// Search queries
export async function searchGlobal(query: string) {
  const db = await getDb();
  if (!db) return { products: [], categories: [], materials: [] };

  try {
    if (query.length === 0) {
      return { products: [], categories: [], materials: [] };
    }

    // Buscar TODOS os produtos, categorias e variações (sem limite)
    const allProducts = await db.select().from(products);
    const allCategories = await db.select().from(categories);
    // Usar apenas variationOptions do sistema global (sem filtro de productId)
    const allVariationOptions = await db.select().from(variationOptions);

    // Filtrar resultados em memória
    const filteredProducts = allProducts.filter(p =>
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      (p.description && p.description.toLowerCase().includes(query.toLowerCase()))
    ).slice(0, 10);

    const filteredCategories = allCategories.filter(c =>
      c.name.toLowerCase().includes(query.toLowerCase())
    ).slice(0, 10);

    const filteredMaterials = allVariationOptions.filter(m =>
      m.name.toLowerCase().includes(query.toLowerCase()) ||
      (m.description && m.description.toLowerCase().includes(query.toLowerCase()))
    ).slice(0, 10);

    return {
      products: filteredProducts,
      categories: filteredCategories,
      materials: filteredMaterials,
    };
  } catch (error) {
    console.error("Search error:", error);
    return { products: [], categories: [], materials: [] };
  }
}


// Reorder variation types
export async function reorderVariationTypes(updates: Array<{ id: number; order: number }>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  try {
    for (const update of updates) {
      await db.update(variationTypes)
        .set({ order: update.order, updatedAt: new Date() })
        .where(eq(variationTypes.id, update.id));
    }
    return true;
  } catch (error) {
    console.error("Error reordering variation types:", error);
    throw error;
  }
}

// Delivery Options queries - usando raw SQL para evitar problemas de tipo
export async function getDeliveryOptionsByProduct(productId: number) {
  const db = await getDb();
  if (!db) return [];
  
  try {
    const result = await db.execute(
      sql`SELECT * FROM productDeliveryOptions WHERE productId = ${productId} ORDER BY \`order\` ASC`
    ) as any;
    const options = result[0] || [];
    // Converter tipos de dados para garantir que sejam números
    return options.map((opt: any) => ({
      ...opt,
      daysToDeliver: parseInt(opt.daysToDeliver) || 0,
      pricePerM2: parseFloat(opt.pricePerM2) || 0,
      isActive: opt.isActive === 1 || opt.isActive === true,
      order: parseInt(opt.order) || 0,
    }));
  } catch (error) {
    console.error("Error fetching delivery options:", error);
    return [];
  }
}

export async function copyDeliveryOptionsFromProduct(sourceProductId: number, targetProductId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  try {
    // Buscar prazos do produto de origem
    const sourceOptions = await getDeliveryOptionsByProduct(sourceProductId);
    
    // Copiar cada prazo para o novo produto
    for (const option of sourceOptions) {
      await createDeliveryOption({
        productId: targetProductId,
        name: option.name,
        daysToDeliver: option.daysToDeliver,
        pricePerM2: option.pricePerM2,
        isActive: option.isActive,
        order: option.order,
      });
    }
    
    return { success: true, copied: sourceOptions.length };
  } catch (error) {
    console.error("Error copying delivery options:", error);
    throw error;
  }
}

export async function createDeliveryOption(data: any) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  try {
    const result = await db.execute(
      sql`INSERT INTO productDeliveryOptions (productId, name, daysToDeliver, pricePerM2, isActive, \`order\`) VALUES (${data.productId}, ${data.name}, ${data.daysToDeliver}, ${data.pricePerM2}, ${data.isActive ?? true}, ${data.order ?? 0})`
    ) as any;
    return result;
  } catch (error) {
    console.error("Error creating delivery option:", error);
    throw error;
  }
}

export async function updateDeliveryOption(id: number, data: any) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  try {
    // Build update query dynamically based on provided fields
    if (data.name !== undefined) {
      await db.execute(
        sql`UPDATE productDeliveryOptions SET name = ${data.name}, updatedAt = NOW() WHERE id = ${id}`
      );
    }
    if (data.daysToDeliver !== undefined) {
      await db.execute(
        sql`UPDATE productDeliveryOptions SET daysToDeliver = ${data.daysToDeliver}, updatedAt = NOW() WHERE id = ${id}`
      );
    }
    if (data.pricePerM2 !== undefined) {
      await db.execute(
        sql`UPDATE productDeliveryOptions SET pricePerM2 = ${data.pricePerM2}, updatedAt = NOW() WHERE id = ${id}`
      );
    }
    if (data.isActive !== undefined) {
      await db.execute(
        sql`UPDATE productDeliveryOptions SET isActive = ${data.isActive}, updatedAt = NOW() WHERE id = ${id}`
      );
    }
    if (data.order !== undefined) {
      await db.execute(
        sql`UPDATE productDeliveryOptions SET \`order\` = ${data.order}, updatedAt = NOW() WHERE id = ${id}`
      );
    }
  } catch (error) {
    console.error("Error updating delivery option:", error);
    throw error;
  }
}

export async function deleteDeliveryOption(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  try {
    await db.execute(
      sql`DELETE FROM productDeliveryOptions WHERE id = ${id}`
    );
  } catch (error) {
    console.error("Error deleting delivery option:", error);
    throw error;
  }
}

export async function reorderDeliveryOptions(updates: Array<{ id: number; order: number }>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  
  try {
    for (const update of updates) {
      await db.execute(
        sql`UPDATE productDeliveryOptions SET \`order\` = ${update.order}, updatedAt = NOW() WHERE id = ${update.id}`
      );
    }
    return true;
  } catch (error) {
    console.error("Error reordering delivery options:", error);
    throw error;
  }
}

// ============================================================
// CART HELPERS
// ============================================================

export async function getCartByUser(userId: number | null, sessionId?: string | null) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  let rows: any;
  if (userId) {
    rows = await db.execute(
      sql`
        SELECT 
          ci.id, ci.userId, ci.sessionId, ci.productId, ci.quantity, ci.shippingWeight,
          ci.selectedAttributes, ci.customDimensions, ci.priceAtCart, ci.pixPriceAtCart, ci.cardPriceAtCart, COALESCE(p.maxInstallments, ci.maxInstallments, 12) as maxInstallments, ci.selectedPaymentMethod,
          ci.artFileUrl, ci.artFileUrls, ci.notes, ci.createdAt, ci.updatedAt,
          ci.shippingMethod, ci.shippingPrice, ci.shippingLabel,
          ci.variationSnapshot, ci.prazoName, ci.prazoHours, ci.urgencyRate, ci.urgencyMultiplier, ci.urgencyUnit, ci.urgencySurcharge,
          ci.forecastDate, ci.forecastLabel, ci.cepDestino,
          COALESCE(ci.freeShippingRules, p.freeShippingRules, '{}') as freeShippingRules,
          COALESCE(ci.globalFreeShippingEligible, p.globalFreeShippingEligible, true) as globalFreeShippingEligible,
          JSON_EXTRACT(p.freeShippingRules, '$.localEnabled') as freeShippingLocalEnabled,
          JSON_EXTRACT(p.freeShippingRules, '$.local') as freeShippingLocalRules,
          JSON_EXTRACT(p.freeShippingRules, '$.carriersEnabled') as freeShippingCarrierEnabled,
          JSON_EXTRACT(p.freeShippingRules, '$.carriers') as freeShippingCarrierRules,
          CONCAT_WS(' ', p.name, NULLIF(TRIM(p.cardSubtitle), '')) as productName, p.imageUrl as productImage,
          p.calculationType, p.unit, p.weight as productWeight, p.width as productWidth,
          p.height as productHeight, p.length as productLength, p.allowMotoExpress, p.showArtworkUpload, p.artworkUploadMode,
          p.motoMaxWeightKg, p.motoMaxWidthM, p.motoMaxHeightM, p.motoMaxLengthM, p.motoMaxCartItems, p.carMaxWeightKg
        FROM cartItems ci
        JOIN products p ON ci.productId = p.id
        WHERE ci.userId = ${userId}
        ORDER BY ci.createdAt ASC, ci.id ASC
      `
    ) as any;
  } else if (sessionId) {
    rows = await db.execute(
      sql`
        SELECT 
          ci.id, ci.userId, ci.sessionId, ci.productId, ci.quantity, ci.shippingWeight,
          ci.selectedAttributes, ci.customDimensions, ci.priceAtCart, ci.pixPriceAtCart, ci.cardPriceAtCart, COALESCE(p.maxInstallments, ci.maxInstallments, 12) as maxInstallments, ci.selectedPaymentMethod,
          ci.artFileUrl, ci.artFileUrls, ci.notes, ci.createdAt, ci.updatedAt,
          ci.shippingMethod, ci.shippingPrice, ci.shippingLabel,
          ci.variationSnapshot, ci.prazoName, ci.prazoHours, ci.urgencyRate, ci.urgencyMultiplier, ci.urgencyUnit, ci.urgencySurcharge,
          ci.forecastDate, ci.forecastLabel, ci.cepDestino,
          COALESCE(ci.freeShippingRules, p.freeShippingRules, '{}') as freeShippingRules,
          COALESCE(ci.globalFreeShippingEligible, p.globalFreeShippingEligible, true) as globalFreeShippingEligible,
          JSON_EXTRACT(p.freeShippingRules, '$.localEnabled') as freeShippingLocalEnabled,
          JSON_EXTRACT(p.freeShippingRules, '$.local') as freeShippingLocalRules,
          JSON_EXTRACT(p.freeShippingRules, '$.carriersEnabled') as freeShippingCarrierEnabled,
          JSON_EXTRACT(p.freeShippingRules, '$.carriers') as freeShippingCarrierRules,
          CONCAT_WS(' ', p.name, NULLIF(TRIM(p.cardSubtitle), '')) as productName, p.imageUrl as productImage,
          p.calculationType, p.unit, p.weight as productWeight, p.width as productWidth,
          p.height as productHeight, p.length as productLength, p.allowMotoExpress, p.showArtworkUpload, p.artworkUploadMode,
          p.motoMaxWeightKg, p.motoMaxWidthM, p.motoMaxHeightM, p.motoMaxLengthM, p.motoMaxCartItems, p.carMaxWeightKg
        FROM cartItems ci
        JOIN products p ON ci.productId = p.id
        WHERE ci.sessionId = ${sessionId}
        ORDER BY ci.createdAt ASC, ci.id ASC
      `
    ) as any;
  } else {
    return [];
  }
  return ((rows[0] ?? []) as any[]).map((row) => ({
    ...row,
    freeShippingLocalEnabled: row.freeShippingLocalEnabled == null ? undefined : Boolean(Number(row.freeShippingLocalEnabled)),
    freeShippingLocalRules: row.freeShippingLocalRules ?? null,
    freeShippingCarrierEnabled: row.freeShippingCarrierEnabled == null ? undefined : Boolean(Number(row.freeShippingCarrierEnabled)),
    freeShippingCarrierRules: row.freeShippingCarrierRules ?? null,
    globalFreeShippingEligible: row.globalFreeShippingEligible !== false &&
      row.globalFreeShippingEligible !== 0 && row.globalFreeShippingEligible !== "0",
  }));
}

/** Move itens do carrinho anônimo para a sessão persistente do cliente após o login. */
export async function mergeGuestCartIntoCustomer(guestSessionId: string | null | undefined, customerId: number) {
  if (!guestSessionId) return;
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const customerSessionId = `cust_${customerId}`;
  await db.execute(sql`
    UPDATE cartItems
    SET sessionId = ${customerSessionId}, userId = NULL, updatedAt = NOW()
    WHERE sessionId = ${guestSessionId}
  `);
}

export async function addToCart(data: {
  userId?: number | null;
  sessionId?: string | null;
  productId: number;
  quantity: number;
  shippingWeight?: number;
  selectedAttributes?: string;
  customDimensions?: string;
  priceAtCart: number;
  pixPriceAtCart?: number;
  cardPriceAtCart?: number;
  maxInstallments?: number;
  selectedPaymentMethod?: "pix" | "cartao";
  artFileUrl?: string;
  artFileUrls?: string;
  notes?: string;
  shippingMethod?: string;
  shippingPrice?: number;
  shippingLabel?: string;
  variationSnapshot?: string;
  prazoName?: string;
  prazoHours?: number;
  urgencyRate?: number;
  urgencyMultiplier?: number;
  urgencyUnit?: string;
  urgencySurcharge?: number;
  forecastDate?: string;
  forecastLabel?: string;
  cepDestino?: string;
  freeShippingRules?: string;
  globalFreeShippingEligible?: boolean;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  let shippingMethod = data.shippingMethod ?? "retirada";
  let shippingPrice = data.shippingPrice ?? 0;
  let shippingLabel = data.shippingLabel ?? null;
  const existingRows = await db.execute(sql`
    SELECT shippingMethod, shippingPrice, shippingLabel
    FROM cartItems
    WHERE userId <=> ${data.userId ?? null} AND sessionId <=> ${data.sessionId ?? null}
    ORDER BY createdAt ASC, id ASC
    LIMIT 1
  `) as any;
  const existingShipping = (existingRows[0] ?? [])[0] as { shippingMethod?: string | null; shippingPrice?: number | string | null; shippingLabel?: string | null } | undefined;
  if (existingShipping?.shippingMethod) {
    shippingMethod = existingShipping.shippingMethod;
    shippingPrice = Number(existingShipping.shippingPrice ?? 0);
    shippingLabel = existingShipping.shippingLabel ?? null;
  }
  const result = await db.execute(
    sql`
      INSERT INTO cartItems (
        userId, sessionId, productId, quantity, shippingWeight, selectedAttributes, customDimensions,
        priceAtCart, pixPriceAtCart, cardPriceAtCart, maxInstallments, selectedPaymentMethod, artFileUrl, artFileUrls, notes, shippingMethod, shippingPrice, shippingLabel,
        variationSnapshot, prazoName, prazoHours, urgencyRate, urgencyMultiplier, urgencyUnit, urgencySurcharge, forecastDate, forecastLabel, cepDestino, freeShippingRules, globalFreeShippingEligible
      )
      VALUES (
        ${data.userId ?? null}, ${data.sessionId ?? null}, ${data.productId}, ${data.quantity}, ${data.shippingWeight ?? null},
        ${data.selectedAttributes ?? null}, ${data.customDimensions ?? null},
        ${data.priceAtCart}, ${data.pixPriceAtCart ?? data.priceAtCart}, ${data.cardPriceAtCart ?? data.priceAtCart}, ${data.maxInstallments ?? 12}, ${data.selectedPaymentMethod ?? "pix"}, ${data.artFileUrl ?? null}, ${data.artFileUrls ?? null}, ${data.notes ?? null},
        ${shippingMethod}, ${shippingPrice}, ${shippingLabel},
        ${data.variationSnapshot ?? null}, ${data.prazoName ?? null}, ${data.prazoHours ?? 0},
        ${data.urgencyRate ?? null}, ${data.urgencyMultiplier ?? null}, ${data.urgencyUnit ?? null}, ${data.urgencySurcharge ?? null},
        ${data.forecastDate ?? null}, ${data.forecastLabel ?? null}, ${data.cepDestino ?? null}, ${data.freeShippingRules ?? null}, ${data.globalFreeShippingEligible ?? true}
      )
    `
  );
  return (result as any).insertId as number;
}

export async function updateCartItemQuantity(
  id: number,
  userId: number | null,
  quantity: number,
  sessionId?: string | null,
  shippingPrice?: number | null,
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const hasShipping = shippingPrice !== undefined && shippingPrice !== null;
  if (userId) {
    if (hasShipping) {
      await db.execute(
        sql`UPDATE cartItems SET quantity = ${quantity}, shippingPrice = ${shippingPrice}, updatedAt = NOW() WHERE id = ${id} AND userId = ${userId}`
      );
    } else {
      await db.execute(
        sql`UPDATE cartItems SET quantity = ${quantity}, updatedAt = NOW() WHERE id = ${id} AND userId = ${userId}`
      );
    }
  } else if (sessionId) {
    if (hasShipping) {
      await db.execute(
        sql`UPDATE cartItems SET quantity = ${quantity}, shippingPrice = ${shippingPrice}, updatedAt = NOW() WHERE id = ${id} AND sessionId = ${sessionId}`
      );
    } else {
      await db.execute(
        sql`UPDATE cartItems SET quantity = ${quantity}, updatedAt = NOW() WHERE id = ${id} AND sessionId = ${sessionId}`
      );
    }
  }
}

export async function updateCartItemDetails(
  id: number,
  userId: number | null,
  sessionId: string | null | undefined,
  data: {
    quantity: number;
    shippingWeight?: number;
    selectedAttributes?: string | null;
    customDimensions?: string | null;
    priceAtCart: number;
    pixPriceAtCart?: number;
    cardPriceAtCart?: number;
    maxInstallments?: number;
    selectedPaymentMethod?: "pix" | "cartao";
    artFileUrl?: string | null;
    artFileUrls?: string | null;
    notes?: string | null;
    variationSnapshot?: string | null;
    prazoName?: string | null;
    prazoHours?: number;
    urgencyRate?: number;
    urgencyMultiplier?: number;
    urgencyUnit?: string;
    urgencySurcharge?: number;
    forecastDate?: string | null;
    forecastLabel?: string | null;
    cepDestino?: string | null;
    freeShippingRules?: string | null;
  },
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const owner = userId ? sql`userId = ${userId}` : sessionId ? sql`sessionId = ${sessionId}` : null;
  if (!owner) return;
  const freeShippingRulesSql = data.freeShippingRules !== undefined ? sql`, freeShippingRules = ${data.freeShippingRules}` : sql``;
  await db.execute(sql`
    UPDATE cartItems SET
      quantity = ${data.quantity}, shippingWeight = ${data.shippingWeight ?? null},
      selectedAttributes = ${data.selectedAttributes ?? null}, customDimensions = ${data.customDimensions ?? null},
      priceAtCart = ${data.priceAtCart}, pixPriceAtCart = ${data.pixPriceAtCart ?? data.priceAtCart},
      maxInstallments = ${data.maxInstallments ?? 12},
      cardPriceAtCart = ${data.cardPriceAtCart ?? data.priceAtCart}, selectedPaymentMethod = ${data.selectedPaymentMethod ?? "pix"},
      artFileUrl = ${data.artFileUrl ?? null}, artFileUrls = ${data.artFileUrls ?? null}, notes = ${data.notes ?? null},
      variationSnapshot = ${data.variationSnapshot ?? null}, prazoName = ${data.prazoName ?? null}, prazoHours = ${data.prazoHours ?? 0},
      urgencyRate = ${data.urgencyRate ?? null}, urgencyMultiplier = ${data.urgencyMultiplier ?? null}, urgencyUnit = ${data.urgencyUnit ?? null}, urgencySurcharge = ${data.urgencySurcharge ?? null},
      forecastDate = ${data.forecastDate ?? null}, forecastLabel = ${data.forecastLabel ?? null}, cepDestino = ${data.cepDestino ?? null}${freeShippingRulesSql}, updatedAt = NOW()
    WHERE id = ${id} AND ${owner}
  `);
}

export async function updateCartShipping(
  userId: number | null,
  sessionId: string | null | undefined,
  shippingMethod: string,
  shippingPrice: number,
  shippingLabel: string,
  destinationCep?: string,
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const cepSql = destinationCep ? sql`, cepDestino = ${destinationCep}` : sql``;
  if (userId) {
    await db.execute(sql`UPDATE cartItems SET shippingMethod = ${shippingMethod}, shippingPrice = ${shippingPrice}, shippingLabel = ${shippingLabel}${cepSql}, updatedAt = NOW() WHERE userId = ${userId}`);
  } else if (sessionId) {
    await db.execute(sql`UPDATE cartItems SET shippingMethod = ${shippingMethod}, shippingPrice = ${shippingPrice}, shippingLabel = ${shippingLabel}${cepSql}, updatedAt = NOW() WHERE sessionId = ${sessionId}`);
  }
}

export async function removeFromCart(id: number, userId: number | null, sessionId?: string | null) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  if (userId) {
    await db.execute(
      sql`DELETE FROM cartItems WHERE id = ${id} AND userId = ${userId}`
    );
  } else if (sessionId) {
    await db.execute(
      sql`DELETE FROM cartItems WHERE id = ${id} AND sessionId = ${sessionId}`
    );
  }
}

export async function clearCart(userId: number | null, sessionId?: string | null) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  if (userId) {
    await db.execute(
      sql`DELETE FROM cartItems WHERE userId = ${userId}`
    );
  } else if (sessionId) {
    await db.execute(
      sql`DELETE FROM cartItems WHERE sessionId = ${sessionId}`
    );
  }
}

export async function getCartItemCount(userId: number | null, sessionId?: string | null): Promise<number> {
  const db = await getDb();
  if (!db) return 0;
  let rows: any;
  if (userId) {
    rows = await db.execute(
      sql`SELECT SUM(quantity) as total FROM cartItems WHERE userId = ${userId}`
    ) as any;
  } else if (sessionId) {
    rows = await db.execute(
      sql`SELECT SUM(quantity) as total FROM cartItems WHERE sessionId = ${sessionId}`
    ) as any;
  } else {
    return 0;
  }
  const row = (rows[0] as any[])[0];
  return Number(row?.total ?? 0);
}

export type AbandonedCartSummary = {
  cartKey: string;
  userId: number | null;
  sessionId: string | null;
  clientName: string | null;
  clientEmail: string | null;
  clientPhone: string | null;
  emailReminderSentAt: Date | null;
  whatsappReminderOpenedAt: Date | null;
  itemCount: number;
  productCount: number;
  totalValue: number;
  products: string;
  lastActivityAt: Date;
  expiresAt: Date;
};

export type AbandonedCartItemDetail = {
  id: number;
  productId: number;
  productName: string;
  productImage: string | null;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  selectedAttributes: string | null;
  variationSnapshot: string | null;
  customDimensions: string | null;
  artFileUrl: string | null;
  notes: string | null;
  updatedAt: Date;
};

export type AbandonedCartCustomerDetail = {
  id: number | null;
  firstName: string | null;
  lastName: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  cpfCnpj: string | null;
  emailVerified: boolean | null;
  status: string | null;
  allowStorePickup: boolean | null;
  addressZipCode: string | null;
  addressStreet: string | null;
  addressNumber: string | null;
  addressComplement: string | null;
  addressNeighborhood: string | null;
  addressCity: string | null;
  addressState: string | null;
  createdAt: Date | null;
};

export type AbandonedCartDetails = {
  customer: AbandonedCartCustomerDetail | null;
  items: AbandonedCartItemDetail[];
};

export type DeletedAbandonedCartHistory = {
  id: number;
  cartKey: string;
  clientName: string | null;
  clientEmail: string | null;
  products: string;
  itemCount: number;
  productCount: number;
  totalValue: number;
  deletionReason: "automatic" | "manual";
  lastActivityAt: Date;
  deletedAt: Date;
};

type AbandonedCartIdentity = { userId: number | null; sessionId: string | null };

function getAbandonedCartKey(identity: AbandonedCartIdentity) {
  return identity.userId !== null ? `user:${identity.userId}` : `session:${identity.sessionId ?? "sem-sessao"}`;
}

async function archiveCartRows(rows: any[], deletionReason: "automatic" | "manual") {
  if (rows.length === 0) return 0;
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const groups = new Map<string, any[]>();
  for (const row of rows) {
    const key = getAbandonedCartKey({ userId: row.userId === null ? null : Number(row.userId), sessionId: row.sessionId ?? null });
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  for (const [cartKey, cartRows] of Array.from(groups.entries())) {
    const first = cartRows[0];
    const products = Array.from(new Set(cartRows.map((row: any) => String(row.productName ?? "Produto não identificado")))).join(", ");
    const itemCount = cartRows.reduce((total: number, row: any) => total + Number(row.quantity ?? 0), 0);
    const totalValue = cartRows.reduce((total: number, row: any) => total + (Number(row.priceAtCart ?? 0) * Number(row.quantity ?? 0)), 0);
    const lastActivityAt = new Date(Math.max(...cartRows.map((row: any) => new Date(row.updatedAt).getTime())));
    await db.execute(sql`
      INSERT INTO deletedAbandonedCarts (cartKey, userId, sessionId, clientName, clientEmail, clientPhone, products, itemCount, productCount, totalValue, snapshot, deletionReason, lastActivityAt)
      VALUES (${cartKey}, ${first.userId ?? null}, ${first.sessionId ?? null}, ${first.clientName ?? null}, ${first.clientEmail ?? null}, ${first.clientPhone ?? null}, ${products}, ${itemCount}, ${new Set(cartRows.map((row: any) => row.productId)).size}, ${totalValue.toFixed(2)}, ${JSON.stringify(cartRows)}, ${deletionReason}, ${lastActivityAt})
    `);
  }
  return groups.size;
}

async function getCartRowsForArchive(identity?: AbandonedCartIdentity) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const filter = identity
    ? sql`ci.userId <=> ${identity.userId} AND ci.sessionId <=> ${identity.sessionId}`
    : sql`EXISTS (SELECT 1 FROM cartItems related WHERE related.userId <=> ci.userId AND related.sessionId <=> ci.sessionId GROUP BY related.userId, related.sessionId HAVING MAX(related.updatedAt) < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 48 HOUR))`;
  const result = await db.execute(sql`
    SELECT ci.*, p.name AS productName,
      COALESCE(NULLIF(CONCAT_WS(' ', ca.firstName, ca.lastName), ''), u.name) AS clientName,
      COALESCE(ca.email, u.email) AS clientEmail,
      ca.phone AS clientPhone
    FROM cartItems ci
    INNER JOIN products p ON p.id = ci.productId
    LEFT JOIN customer_accounts ca ON ci.sessionId = CONCAT('cust_', ca.id)
    LEFT JOIN users u ON ci.userId = u.id
    WHERE ${filter}
  `) as any;
  return (result[0] ?? []) as any[];
}

function assertAbandonedCartIdentity(identity: AbandonedCartIdentity) {
  if (identity.userId === null && !identity.sessionId) {
    throw new Error("Identificação do carrinho é obrigatória");
  }
}

/**
 * Agrupa todos os carrinhos ainda abertos para acompanhamento administrativo.
 * Um carrinho é definido pela conta do cliente ou pela sessão anônima e expira
 * 48 horas após a última movimentação de qualquer um de seus itens.
 */
export async function getAbandonedCartSummaries(): Promise<AbandonedCartSummary[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.execute(sql`
    SELECT
      CASE
        WHEN ci.userId IS NOT NULL THEN CONCAT('user:', ci.userId)
        ELSE CONCAT('session:', COALESCE(ci.sessionId, 'sem-sessao'))
      END AS cartKey,
      ci.userId,
      ci.sessionId,
      SUM(ci.quantity) AS itemCount,
      COUNT(*) AS productCount,
      COALESCE(SUM(CAST(ci.priceAtCart AS DECIMAL(12,2)) * ci.quantity), 0) AS totalValue,
      GROUP_CONCAT(DISTINCT p.name ORDER BY p.name SEPARATOR ', ') AS products,
      COALESCE(NULLIF(MAX(CONCAT_WS(' ', ca.firstName, ca.lastName)), ''), MAX(u.name)) AS clientName,
      COALESCE(MAX(ca.email), MAX(u.email)) AS clientEmail,
      MAX(ca.phone) AS clientPhone,
      (SELECT MAX(r.sentAt) FROM abandonedCartReminders r WHERE r.cartKey = CASE WHEN ci.userId IS NOT NULL THEN CONCAT('user:', ci.userId) ELSE CONCAT('session:', COALESCE(ci.sessionId, 'sem-sessao')) END AND r.channel = 'email' AND r.status = 'sent') AS emailReminderSentAt,
      (SELECT MAX(r.createdAt) FROM abandonedCartReminders r WHERE r.cartKey = CASE WHEN ci.userId IS NOT NULL THEN CONCAT('user:', ci.userId) ELSE CONCAT('session:', COALESCE(ci.sessionId, 'sem-sessao')) END AND r.channel = 'whatsapp' AND r.status = 'prepared') AS whatsappReminderOpenedAt,
      MAX(ci.updatedAt) AS lastActivityAt,
      DATE_ADD(MAX(ci.updatedAt), INTERVAL 48 HOUR) AS expiresAt
    FROM cartItems ci
    INNER JOIN products p ON p.id = ci.productId
    LEFT JOIN customer_accounts ca ON ci.sessionId = CONCAT('cust_', ca.id)
    LEFT JOIN users u ON ci.userId = u.id
    GROUP BY ci.userId, ci.sessionId
    ORDER BY MAX(ci.updatedAt) ASC
  `) as any;

  const rows = (result[0] ?? []) as any[];
  return rows.map((row) => ({
    cartKey: String(row.cartKey),
    userId: row.userId === null || row.userId === undefined ? null : Number(row.userId),
    sessionId: row.sessionId ?? null,
    clientName: row.clientName ?? null,
    clientEmail: row.clientEmail ?? null,
    clientPhone: row.clientPhone ?? null,
    emailReminderSentAt: row.emailReminderSentAt ? new Date(row.emailReminderSentAt) : null,
    whatsappReminderOpenedAt: row.whatsappReminderOpenedAt ? new Date(row.whatsappReminderOpenedAt) : null,
    itemCount: Number(row.itemCount ?? 0),
    productCount: Number(row.productCount ?? 0),
    totalValue: Number(row.totalValue ?? 0),
    products: String(row.products ?? "Produto não identificado"),
    lastActivityAt: new Date(row.lastActivityAt),
    expiresAt: new Date(row.expiresAt),
  }));
}

/** Retorna produtos e dados cadastrais disponíveis de um carrinho específico. */
export async function getAbandonedCartDetails(identity: AbandonedCartIdentity): Promise<AbandonedCartDetails> {
  assertAbandonedCartIdentity(identity);
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // A mesma ordenação determinística ORDER BY ci.updatedAt DESC, ci.id DESC
  // usada na leitura principal do carrinho mantém o item alterado como referência.
  const itemResult = await db.execute(sql`
    SELECT
      ci.id,
      ci.productId,
      p.name AS productName,
      p.imageUrl AS productImage,
      ci.quantity,
      ci.priceAtCart AS unitPrice,
      (CAST(ci.priceAtCart AS DECIMAL(12,2)) * ci.quantity) AS totalPrice,
      ci.selectedAttributes,
      ci.variationSnapshot,
      ci.customDimensions,
      ci.artFileUrl,
      ci.notes,
      ci.updatedAt
    FROM cartItems ci
    INNER JOIN products p ON p.id = ci.productId
    WHERE ci.userId <=> ${identity.userId}
      AND ci.sessionId <=> ${identity.sessionId}
    ORDER BY ci.updatedAt DESC, ci.id DESC
  `) as any;

  const rows = (itemResult[0] ?? []) as any[];
  const items = rows.map((row) => ({
    id: Number(row.id),
    productId: Number(row.productId),
    productName: String(row.productName ?? "Produto não identificado"),
    productImage: row.productImage ?? null,
    quantity: Number(row.quantity ?? 0),
    unitPrice: Number(row.unitPrice ?? 0),
    totalPrice: Number(row.totalPrice ?? 0),
    selectedAttributes: row.selectedAttributes ?? null,
    variationSnapshot: row.variationSnapshot ?? null,
    customDimensions: row.customDimensions ?? null,
    artFileUrl: row.artFileUrl ?? null,
    notes: row.notes ?? null,
    updatedAt: new Date(row.updatedAt),
  }));

  const customerResult = await db.execute(sql`
    SELECT
      ca.id,
      ca.firstName,
      ca.lastName,
      COALESCE(NULLIF(CONCAT_WS(' ', ca.firstName, ca.lastName), ''), u.name) AS name,
      COALESCE(ca.email, u.email) AS email,
      ca.phone,
      ca.cpfCnpj,
      ca.emailVerified,
      ca.status,
      ca.allowStorePickup,
      ca.addressZipCode,
      ca.addressStreet,
      ca.addressNumber,
      ca.addressComplement,
      ca.addressNeighborhood,
      ca.addressCity,
      ca.addressState,
      ca.createdAt
    FROM cartItems ci
    LEFT JOIN customer_accounts ca ON ci.sessionId = CONCAT('cust_', ca.id)
    LEFT JOIN users u ON ci.userId = u.id
    WHERE ci.userId <=> ${identity.userId}
      AND ci.sessionId <=> ${identity.sessionId}
    LIMIT 1
  `) as any;
  const customerRow = ((customerResult[0] ?? []) as any[])[0];
  const customer = customerRow && (customerRow.id || customerRow.name || customerRow.email)
    ? {
        id: customerRow.id === null || customerRow.id === undefined ? null : Number(customerRow.id),
        firstName: customerRow.firstName ?? null,
        lastName: customerRow.lastName ?? null,
        name: customerRow.name ?? null,
        email: customerRow.email ?? null,
        phone: customerRow.phone ?? null,
        cpfCnpj: customerRow.cpfCnpj ?? null,
        emailVerified: customerRow.emailVerified === null || customerRow.emailVerified === undefined ? null : Boolean(customerRow.emailVerified),
        status: customerRow.status ?? null,
        allowStorePickup: customerRow.allowStorePickup === null || customerRow.allowStorePickup === undefined ? null : Boolean(customerRow.allowStorePickup),
        addressZipCode: customerRow.addressZipCode ?? null,
        addressStreet: customerRow.addressStreet ?? null,
        addressNumber: customerRow.addressNumber ?? null,
        addressComplement: customerRow.addressComplement ?? null,
        addressNeighborhood: customerRow.addressNeighborhood ?? null,
        addressCity: customerRow.addressCity ?? null,
        addressState: customerRow.addressState ?? null,
        createdAt: customerRow.createdAt ? new Date(Number(customerRow.createdAt)) : null,
      }
    : null;

  return { customer, items };
}

/** Exclui todos os itens de um único carrinho identificado por conta ou sessão. */
export async function deleteAbandonedCart(identity: AbandonedCartIdentity): Promise<{ deletedItems: number }> {
  assertAbandonedCartIdentity(identity);
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rowsToArchive = await getCartRowsForArchive(identity);
  await archiveCartRows(rowsToArchive, "manual");

  const result = await db.execute(sql`
    DELETE FROM cartItems
    WHERE userId <=> ${identity.userId}
      AND sessionId <=> ${identity.sessionId}
  `) as any;

  return { deletedItems: Number(result[0]?.affectedRows ?? result.affectedRows ?? 0) };
}

export async function getDeletedAbandonedCartHistory(limit = 100): Promise<DeletedAbandonedCartHistory[]> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.execute(sql`
    SELECT id, cartKey, clientName, clientEmail, products, itemCount, productCount, totalValue, deletionReason, lastActivityAt, deletedAt
    FROM deletedAbandonedCarts
    ORDER BY deletedAt DESC
    LIMIT ${Math.min(Math.max(limit, 1), 200)}
  `) as any;
  return ((result[0] ?? []) as any[]).map((row) => ({
    id: Number(row.id), cartKey: String(row.cartKey), clientName: row.clientName ?? null, clientEmail: row.clientEmail ?? null,
    products: String(row.products), itemCount: Number(row.itemCount), productCount: Number(row.productCount), totalValue: Number(row.totalValue),
    deletionReason: row.deletionReason, lastActivityAt: new Date(row.lastActivityAt), deletedAt: new Date(row.deletedAt),
  }));
}

export async function clearDeletedAbandonedCartHistory() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.execute(sql`DELETE FROM deletedAbandonedCarts`) as any;
  return { deletedRecords: Number(result[0]?.affectedRows ?? result.affectedRows ?? 0) };
}

export async function deleteDeletedAbandonedCartHistoryItem(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.execute(sql`DELETE FROM deletedAbandonedCarts WHERE id = ${id}`) as any;
  return { deletedRecords: Number(result[0]?.affectedRows ?? result.affectedRows ?? 0) };
}

export async function recordAbandonedCartReminder(
  identity: AbandonedCartIdentity,
  channel: "email" | "whatsapp",
  recipient: string,
  status: "sent" | "prepared" | "failed" = "sent"
) {
  assertAbandonedCartIdentity(identity);
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.execute(sql`
    INSERT INTO abandonedCartReminders (cartKey, channel, recipient, status, sentAt)
    VALUES (${getAbandonedCartKey(identity)}, ${channel}, ${recipient}, ${status}, ${status === "sent" ? new Date() : null})
  `);
}

/** Remove somente carrinhos cuja última atividade inteira tenha ultrapassado 48 horas. */
export async function cleanupExpiredAbandonedCarts(): Promise<{ deletedItems: number }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rowsToArchive = await getCartRowsForArchive();
  await archiveCartRows(rowsToArchive, "automatic");

  const result = await db.execute(sql`
    DELETE ci
    FROM cartItems ci
    INNER JOIN (
      SELECT userId, sessionId
      FROM cartItems
      GROUP BY userId, sessionId
      HAVING MAX(updatedAt) < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 48 HOUR)
    ) expiredCarts
      ON ci.userId <=> expiredCarts.userId
      AND ci.sessionId <=> expiredCarts.sessionId
  `) as any;

  return { deletedItems: Number(result[0]?.affectedRows ?? result.affectedRows ?? 0) };
}

// ============================================================
// CHECKOUT HELPERS
// ============================================================

export async function createOrderFromCart(data: {
  userId: number;
  clientId: number;
  customerId?: number | null; // ID do cliente da loja (customer auth)
  sellerId?: number | null;
  sellerName?: string | null;
  salesOwnerType?: "seller" | "admin" | null;
  salesOwnerName?: string | null;
  guestToken?: string | null;
  guestEmail?: string | null;
  guestName?: string | null;
  orderNumber?: string;
  totalPrice: number;
  notes?: string;
  deliveryStreet: string;
  deliveryNumber: string;
  deliveryComplement?: string;
  deliveryReference?: string;
  deliveryNeighborhood: string;
  deliveryCity: string;
  deliveryState: string;
  deliveryZipCode: string;
  deliveryFullName: string;
  deliveryPhone: string;
  shippingMethod?: string | null;
  shippingPrice?: number;
  shippingLabel?: string | null;
  paymentMethod?: string | null;
  initialStatus?: string;
  cartItems: Array<{
    productId: number;
    productName: string;
    quantity: number;
    priceAtCart: number;
    selectedAttributes?: string;
    variationSnapshot?: string;
    customDimensions?: string;
    artFileUrl?: string;
    artFileUrls?: string;
    notes?: string;
    prazoName?: string | null;
    prazoHours?: number | null;
    urgencyRate?: number | null;
    urgencyMultiplier?: number | null;
    urgencyUnit?: string | null;
    urgencySurcharge?: number | null;
    forecastDate?: string | null;
    forecastLabel?: string | null;
    shippingMethod?: string | null;
    shippingPrice?: number | null;
    shippingLabel?: string | null;
    cepDestino?: string | null;
  }>;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const orderNumber = await allocateNextOrderNumber(db);

  // Criar o pedido
  let orderId: number;
  try {
    const orderResult = await db.execute(
      sql`
        INSERT INTO orders (
          clientId, userId, customerId, sellerId, sellerName, salesOwnerType, salesOwnerName, orderNumber, status, totalPrice, paymentStatus, notes,
          deliveryStreet, deliveryNumber, deliveryComplement, deliveryReference, deliveryNeighborhood,
          deliveryCity, deliveryState, deliveryZipCode, deliveryFullName, deliveryPhone,
          guestToken, guestEmail, guestName, shippingMethod, shippingPrice, shippingLabel, payment_method
        ) VALUES (
          ${data.clientId}, ${data.userId}, ${data.customerId ?? null}, ${data.sellerId ?? null}, ${data.sellerName ?? null}, ${data.salesOwnerType ?? null}, ${data.salesOwnerName ?? null}, ${orderNumber},
          ${data.initialStatus ?? 'pagamento_retirada'},
          ${data.totalPrice}, 'pendente', ${data.notes ?? null},
          ${data.deliveryStreet}, ${data.deliveryNumber}, ${data.deliveryComplement ?? null}, ${data.deliveryReference ?? null},
          ${data.deliveryNeighborhood}, ${data.deliveryCity}, ${data.deliveryState},
          ${data.deliveryZipCode}, ${data.deliveryFullName}, ${data.deliveryPhone},
          ${data.guestToken ?? null}, ${data.guestEmail ?? null}, ${data.guestName ?? null},
          ${data.shippingMethod ?? null}, ${data.shippingPrice ?? 0}, ${data.shippingLabel ?? null}, ${data.paymentMethod ?? null}
        )
      `
    );
    // Logar o resultado bruto para diagnóstico

    // drizzle-orm/mysql2: db.execute() retorna [ResultSetHeader, FieldPacket[]]
    // ResultSetHeader tem insertId diretamente em result[0].insertId
    const rawId =
      (orderResult as any)[0]?.insertId ??
      (orderResult as any).insertId ??
      (orderResult as any).rows?.[0]?.id ??
      (orderResult as any).lastInsertRowid;

    orderId = Number(rawId);

    if (!orderId || isNaN(orderId) || orderId <= 0) {
      throw new Error(`orderId não foi gerado corretamente. orderResult: ${JSON.stringify(orderResult)}`);
    }
  } catch (err: any) {
    console.error("[DB] ❌ INSERT orders FALHOU:");
    console.error("[DB] tabela: orders");
    console.error("[DB] erro:", err.message);
    throw new Error(`Failed INSERT orders: ${err.message}`);
  }

  // Inserir os itens do pedido
  console.log(`[DB] Inserindo ${data.cartItems.length} itens para orderId=${orderId}`);
  for (let i = 0; i < data.cartItems.length; i++) {
    const item = data.cartItems[i];
    console.log(`[DB] Item [${i}]: productId=${item.productId}, productName=${item.productName}, qty=${item.quantity}, price=${item.priceAtCart}`);
    try {
      const productIdVal = item.productId ? Number(item.productId) : null;
      const itemResult = await db.execute(
        sql`
          INSERT INTO orderItems (orderId, productId, productName, quantity, priceAtOrder, selectedAttributes, variationSnapshot, customDimensions, artFileUrl, artFileUrls, notes, prazoName, prazoHours, urgencyRate, urgencyMultiplier, urgencyUnit, urgencySurcharge, forecastDate, forecastLabel, shippingMethod, shippingPrice, shippingLabel, cepDestino, preProductionStatus)
          VALUES (${orderId}, ${productIdVal}, ${item.productName ?? 'Produto'}, ${item.quantity}, ${item.priceAtCart},
            ${item.selectedAttributes ?? null}, ${item.variationSnapshot ?? null}, ${item.customDimensions ?? null}, ${item.artFileUrl ?? null}, ${item.artFileUrls ?? null}, ${item.notes ?? null},
            ${item.prazoName ?? null}, ${item.prazoHours ?? 0}, ${item.urgencyRate ?? null}, ${item.urgencyMultiplier ?? null}, ${item.urgencyUnit ?? null}, ${item.urgencySurcharge ?? null}, ${item.forecastDate ?? null}, ${item.forecastLabel ?? null},
            ${item.shippingMethod ?? null}, ${item.shippingPrice ?? 0}, ${item.shippingLabel ?? null}, ${item.cepDestino ?? null},
            ${data.initialStatus === "analisando" ? "liberado_analise" : "aguardando_liberacao_comercial"})
        `
      );
      const itemInsertId = (itemResult as any)[0]?.insertId ?? (itemResult as any).insertId;
      console.log(`[DB] ✅ orderItem [${i}] inserido com id=${itemInsertId}`);
    } catch (err: any) {
      console.error(`[DB] ❌ INSERT orderItems [${i}] FALHOU:`);
      console.error("[DB] tabela: orderItems");
      console.error("[DB] item:", JSON.stringify(item));
      console.error("[DB] erro:", err.message);
      // Não re-throw: salvar o pedido mesmo sem itens para não perder a venda
      // O admin pode reconciliar manualmente
    }
  }
  console.log(`[DB] Itens do pedido ${orderId} processados`);

  // Registrar histórico de status
  try {
    await db.execute(
      sql`
        INSERT INTO orderStatusHistory (orderId, newStatus, changedBy, notes)
        VALUES (${orderId}, ${data.initialStatus ?? 'pagamento_retirada'}, ${data.userId}, 'Pedido criado pelo cliente')
      `
    );
  } catch (err: any) {
    console.error("[DB] ⚠️ INSERT orderStatusHistory FALHOU (não-crítico):", err.message);
    // Não re-throw - não é crítico
  }

  return orderId;
}

export async function getOrdersByUser(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rows = await db.execute(
    sql`
      SELECT 
        o.id, o.orderNumber,
        CASE
          WHEN o.status IN ('cancelado', 'entregue', 'pronto_entrega', 'pronto_retirada') THEN o.status
          WHEN COUNT(oi.id) > 0 AND SUM(CASE WHEN oi.preProductionStatus IN ('em_producao', 'impresso', 'acabamento_finalizado') THEN 0 ELSE 1 END) > 0 THEN 'analisando'
          WHEN COUNT(oi.id) > 0 THEN 'em_producao'
          ELSE o.status
        END as status,
        o.totalPrice, o.paymentStatus,
        o.deliveryCity, o.deliveryState, o.createdAt, o.updatedAt,
        o.shippingMethod, o.payment_method as paymentMethod,
        COUNT(oi.id) as itemCount
      FROM orders o
      LEFT JOIN orderItems oi ON o.id = oi.orderId
      WHERE o.userId = ${userId}
      GROUP BY o.id
      ORDER BY o.createdAt DESC
    `
  ) as any;
  return (rows[0] ?? []) as any[];
}

/** Status macro do cliente: o pedido só avança quando todos os itens chegam à produção. */
export function deriveCustomerOrderStatus(orderStatus: string | null | undefined, items: Array<{ preProductionStatus?: string | null; expeditionStatus?: string | null; correctionAction?: string | null }>) {
  if (items.some((item) => item.correctionAction === "rework" || item.preProductionStatus === "refazendo_material")) return "em_producao";
  const expeditionRank: Record<string, number> = { pronto_retirada: 1, em_transporte: 2, entregue: 3 };
  const expeditionRanks = items.map((item) => expeditionRank[item.expeditionStatus ?? ""] ?? 0);
  if (items.length > 0 && expeditionRanks.every((rank) => rank >= 3)) return "entregue";
  if (items.length > 0 && expeditionRanks.every((rank) => rank >= 2)) return "em_transporte";
  if (items.length > 0 && expeditionRanks.every((rank) => rank >= 1)) return "pronto_retirada";
  if (["cancelado"].includes(orderStatus ?? "")) return orderStatus;
  if (items.length > 0 && items.every((item) => ["em_producao", "impresso", "acabamento_finalizado"].includes(item.preProductionStatus ?? ""))) return "em_producao";
  if (["entregue", "pronto_entrega", "pronto_retirada"].includes(orderStatus ?? "")) return orderStatus;
  if (items.length > 0 && items.some((item) => item.preProductionStatus)) return "analisando";
  return orderStatus;
}

export async function getOrderDetailByUser(orderId: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Buscar o pedido
  const orderRows = await db.execute(
    sql`SELECT * FROM orders WHERE id = ${orderId} AND userId = ${userId}`
  ) as any;
  const order = ((orderRows[0] ?? []) as any[])[0];
  if (!order) return null;

  // Buscar os itens
  const itemRows = await db.execute(
    sql`
      SELECT oi.*, p.imageUrl as productImage, e.status as expeditionStatus, e.delivery_protocol as deliveryProtocol
      FROM orderItems oi
      LEFT JOIN products p ON oi.productId = p.id
      LEFT JOIN orderItemExpeditions e ON e.orderItemId = oi.id
      WHERE oi.orderId = ${orderId}
    `
  ) as any;
  const items = (itemRows[0] ?? []) as any[];

  return { order: { ...order, status: deriveCustomerOrderStatus(order.status, items) }, items };
}

export async function getOrderStatusHistory(orderId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rows = await db.execute(
    sql`SELECT * FROM orderStatusHistory WHERE orderId = ${orderId} ORDER BY createdAt ASC`
  ) as any;
  return (rows[0] ?? []) as any[];
}

export async function getEmailHistory(orderId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rows = await db.execute(
    sql`SELECT * FROM emailHistory WHERE orderId = ${orderId} ORDER BY sentAt DESC`
  ) as any;
  return (rows[0] ?? []) as any[];
}

export async function getEmailHistoryByOrderItem(orderItemId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const rows = await db.execute(
    sql`SELECT * FROM emailHistory WHERE orderItemId = ${orderItemId} ORDER BY sentAt DESC`
  ) as any;
  return (rows[0] ?? []) as any[];
}

export async function addEmailToHistory(data: {
  orderId: number;
  orderItemId?: number | null;
  recipientEmail: string;
  recipientName?: string | null;
  emailType: string;
  subject: string;
  templateName?: string | null;
  operatorNote?: string | null;
  proofImageUrl?: string | null;
  status?: string;
  errorMessage?: string | null;
}) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.execute(sql`
    INSERT INTO emailHistory (
      orderId, orderItemId, recipientEmail, recipientName, emailType, subject,
      templateName, operatorNote, proofImageUrl, status, errorMessage
    ) VALUES (
      ${data.orderId},
      ${data.orderItemId ?? null},
      ${data.recipientEmail},
      ${data.recipientName ?? null},
      ${data.emailType},
      ${data.subject},
      ${data.templateName ?? null},
      ${data.operatorNote ?? null},
      ${data.proofImageUrl ?? null},
      ${data.status ?? 'sent'},
      ${data.errorMessage ?? null}
    )
  `) as any;
  return result;
}
