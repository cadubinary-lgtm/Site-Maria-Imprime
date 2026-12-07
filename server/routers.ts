import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, router, protectedProcedure } from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { findCarrierFreeShippingRule, normalizeFreeShippingRules, validateFreeShippingRules } from "../shared/free-shipping-rules";
import { parse as parseCookieHeader } from "cookie";
import type { Request as ExpressRequest, Response as ExpressResponse } from "express";
import { resolveInsertedProductId } from "./product-insert-result";
import { getProductPriceTiers, replaceProductPriceTiers } from "./product-price-tiers";

/** Lê um cookie diretamente do header Cookie da requisição (sem cookie-parser) */
function getCookieFromReq(req: ExpressRequest, name: string): string | undefined {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return undefined;
  const parsed = parseCookieHeader(cookieHeader);
  return parsed[name] || undefined;
}
import {
  getAllProducts,
  getAllProductsForAdmin,
  getProductsBySegment,
  getProductIdsBySegmentId,
  getProductById,
  getProductByName,
  getOrdersByClient,
  getOrderById,
  getAllOrders,
  updateOrderStatus,
  recordProductionStatusHistory,
  createOrder,
  getDb,
  getAllSegments,
  getSegmentBySlug,
  getCategoriesBySegment,
  getProductsByCategory,
  getVariationTypesByProduct,
  getProductVariationConfiguration,
  getProductVariationOptionIds,
  reorderProducts,
  reorderProductVariationGroups,
  reorderProductVariationOptions,
  removeProductVariationOptionLink,
  setProductVariationOptionLink,
  replaceProductVariationOptionLinks,
  copyProductVariationOptionLinks,
  getGlobalVariationTypesWithOptions,
  linkGlobalVariationToProduct,
  createVariationType,
  createVariationOption,
  deleteVariationType,
  updateVariationType,
  deleteVariationOption,
  getCartByUser,
  addToCart,
  updateCartItemDetails,
  updateCartItemQuantity,
  updateCartShipping,
  removeFromCart,
  clearCart,
  getCartItemCount,
  updateVariationOption,
  reorderVariationTypes,
  reorderVariationOptions,
  syncGlobalVariationOptions,
  syncGlobalVariationName,
  getOrderItemVariations,
  addOrderItemVariation,
  createFileCheck,
  getFileCheckByOrderItem,
  updateFileCheckStatus,
  searchGlobal,
  createSegment,
  updateSegment,
  deleteSegment,
  reorderSegment,
  getDeliveryOptionsByProduct,
  createDeliveryOption,
  updateDeliveryOption,
  deleteDeliveryOption,
  reorderDeliveryOptions,
  copyDeliveryOptionsFromProduct,
  createOrderFromCart,
  getOrdersByUser,
  getOrderDetailByUser,
  getOrderStatusHistory,
  getEmailHistory,
  getEmailHistoryByOrderItem,
  addEmailToHistory,
  deriveCustomerOrderStatus,
  getAbandonedCartSummaries,
} from "./db";
import { asc, desc, inArray, and, or, eq, isNull } from "drizzle-orm";
import { nanoid } from "nanoid";
import { products, productSegments, orders, orderItems, orderArtPreviews, orderProductionStatusHistory, segments, sellers, adminAccounts, clients, quotations, sellerCommissions, customerAccounts } from "../drizzle/schema";

const productPriceTiersSchema = z.array(z.object({
  minQuantity: z.number().int().positive(),
  maxQuantity: z.number().int().positive().nullable().optional(),
  unitPrice: z.number().nonnegative(),
})).max(100);
import { crmRouter } from "./routers-crm";
import { customerAuthRouter } from "./routers/customerAuth";
import { financialRouter } from "./routers-financial";
import { web2printRouter } from "./routers-web2print";
import { automationRouter } from "./routers-automation";
import { attributesRouter } from "./routers-attributes";
import { productSegmentsRouter } from "./routers-product-segments";
import { pricingRouter } from "./routers-pricing";
import { pricingRulesRouter } from "./routers-pricing-rules";
import { logisticsRouter } from "./routers-logistics";
import { gerenciadorFinanceiroRouter, gestaoFiscalRouter } from "./routers-gerenciador";
import { financeiroRouter } from "./routers-financeiro";
import { adminAuthRouter, adminOrManusAuthProcedure } from "./routers-admin-auth";
import { paymentRouter } from "./routers-payment";
import { artUploadRouter } from "./artUploadRouter";
import { quotationsRouter } from "./quotationsRouter";
import { variationsCvRouter } from "./variationsCvRouter";
import { variationsOffsetRouter } from "./variationsOffsetRouter";
import { companySettingsRouter } from "./companySettingsRouter";
import { siteContentRouter } from "./siteContentRouter";
import { printTemplatesRouter } from "./printTemplatesRouter";
import { abandonedCartsRouter } from "./abandonedCartsRouter";
import { preImpressaoHistoryRouter } from "./preImpressaoHistoryRouter";
import { ordersTrashRouter } from "./ordersTrashRouter";
import { productPaymentPricingRouter } from "./routers-product-payment-pricing";
import { cardPricingRouter } from "./routers-card-pricing";
import { expeditionRouter } from "./expeditionRouter";
import { homeCarouselRouter } from "./homeCarouselRouter";
import { homePromotionRouter } from "./homePromotionRouter";
import { globalDeliveryOptionsRouter } from "./globalDeliveryOptionsRouter";
import { sellersRouter } from "./sellersRouter";
import { buildRipDownloadName, getRipDownloadDetails, originalFileNameFromUrl } from "./rip-download";

function requireOrderOperationalAccess(ctx: any) {
  if (ctx.adminUser?.role === "seller") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Vendedores podem acompanhar somente os pedidos da própria carteira; alterações de pagamento e produção são realizadas pela equipe administrativa." });
  }
}
import { authenticateAdminRequest } from "./admin-auth";
import { ensureSellerCommissionForOrder } from "./sellerCommissionService";
import { calculateCardPriceFromBase, getGlobalCardFeePercentage } from "./card-pricing";

/** Resolve exclusivamente a sessão comercial ativa, sem aceitar vendedor informado pelo navegador. */
async function getCheckoutSeller(req: ExpressRequest): Promise<{ id: number; name: string; allowStorePickupPayment: boolean } | null> {
  const session = await authenticateAdminRequest(req);
  if (!session || session.role !== "seller") return null;
  const db = await getDb();
  if (!db) return null;
  const [seller] = await db.select({ id: sellers.id, status: sellers.status, allowStorePickupPayment: sellers.allowStorePickupPayment })
    .from(sellers).where(eq(sellers.adminAccountId, session.adminId)).limit(1);
  return seller?.status === "active" ? { id: seller.id, name: session.name, allowStorePickupPayment: Boolean(seller.allowStorePickupPayment) } : null;
}

// Alias: aceita tanto admin_session (site oficial) quanto Manus OAuth
// Usado em todas as procedures do checkout/erp que o painel admin consome
const adminAnyProcedure = adminOrManusAuthProcedure;

// Procedimento protegido apenas para admin
export const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Apenas admin pode acessar" });
  }
  return next({ ctx });
});

// Procedimento protegido apenas para produção
export const productionProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "production") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Apenas produção pode acessar" });
  }
  return next({ ctx });
});

export const appRouter = router({
  system: systemRouter,
  customerAuth: customerAuthRouter,
  adminAuth: adminAuthRouter,
  logistics: logisticsRouter,
  payment: paymentRouter,
  artUpload: artUploadRouter,
  quotations: quotationsRouter,
  variationsCv: variationsCvRouter,
  variationsOffset: variationsOffsetRouter,
  companySettings: companySettingsRouter,
  siteContent: siteContentRouter,
  printTemplates: printTemplatesRouter,
  abandonedCarts: abandonedCartsRouter,
  preImpressaoHistory: preImpressaoHistoryRouter,
  ordersTrash: ordersTrashRouter,
  productPaymentPricing: productPaymentPricingRouter,
  cardPricing: cardPricingRouter,
  expedition: expeditionRouter,
  homeCarousel: homeCarouselRouter,
  homePromotion: homePromotionRouter,
  globalDeliveryOptions: globalDeliveryOptionsRouter,
  sellers: sellersRouter,
  gerenciadorFinanceiro: gerenciadorFinanceiroRouter,
  gestaoFiscal: gestaoFiscalRouter,
  financeiro: financeiroRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // Products - Público (qualquer um pode ver)
  products: router({
    getAll: publicProcedure.query(() => getAllProducts()),
    getPriceTiers: publicProcedure
      .input(z.object({ productId: z.number().int().positive() }))
      .query(({ input }) => getProductPriceTiers(input.productId)),
    getBySegment: publicProcedure
      .input(z.object({ segment: z.string() }))
      .query(({ input }) => getProductsBySegment(input.segment)),
    getBySegmentId: publicProcedure
      .input(z.object({ segmentId: z.number() }))
      .query(({ input }) => getProductIdsBySegmentId(input.segmentId)),
    getById: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(({ input }) => getProductById(input.id)),
    updatePrice: adminProcedure
      .input(z.object({
        productId: z.number(),
        price: z.string(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");
        
        const result = await db.update(products)
          .set({ price: input.price as any })
          .where(eq(products.id, input.productId));
        return result;
      }),
    updateProduct: protectedProcedure
      .input(z.object({
        productId: z.number(),
        name: z.string().optional(),
        description: z.string().optional(),
        price: z.string().optional(),
        segment: z.string().optional(),
        imageUrl: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");
        
        const updateData: any = {};
        if (input.name) updateData.name = input.name;
        if (input.description) updateData.description = input.description;
        if (input.price) updateData.price = input.price;
        if (input.segment) updateData.segment = input.segment;
        if (input.imageUrl) updateData.imageUrl = input.imageUrl;
        
        const result = await db.update(products)
          .set(updateData)
          .where(eq(products.id, input.productId));
        return result;
      }),
  }),

  // Segments - Público e Admin
  segments: router({
    list: publicProcedure.query(() => getAllSegments()),
    getAll: publicProcedure.query(() => getAllSegments()),
    getBySlug: publicProcedure
      .input(z.object({ slug: z.string() }))
      .query(({ input }) => getSegmentBySlug(input.slug)),
    create: adminAnyProcedure
      .input(z.object({
        name: z.string(),
        icon: z.string().optional(),
        slug: z.string(),
      }))
      .mutation(async ({ input }) => {
        return createSegment(input.name, input.icon || '', input.slug);
      }),
    update: adminAnyProcedure
      .input(z.object({
        id: z.number(),
        name: z.string(),
        slug: z.string().optional(),
        icon: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        return updateSegment(input.id, input.name, input.icon || '', input.slug);
      }),
    delete: adminAnyProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        return deleteSegment(input.id);
      }),
    reorder: adminAnyProcedure
      .input(z.object({
        id: z.number(),
        direction: z.enum(['up', 'down']),
      }))
      .mutation(async ({ input }) => {
        return reorderSegment(input.id, input.direction);
      }),
  }),

  // Categories - Público
  categories: router({
    getBySegment: publicProcedure
      .input(z.object({ segmentId: z.number() }))
      .query(({ input }) => getCategoriesBySegment(input.segmentId)),
    getProducts: publicProcedure
      .input(z.object({ categoryId: z.number() }))
      .query(({ input }) => getProductsByCategory(input.categoryId)),
  }),

  // Admin - Gerenciar produtos
  admin: router({
    getAllProducts: adminAnyProcedure.query(() => getAllProductsForAdmin()),

    setProductActive: adminAnyProcedure
      .input(z.object({ id: z.number().int().positive(), isActive: z.boolean() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

        const [product] = await db.select({ id: products.id }).from(products).where(eq(products.id, input.id)).limit(1);
        if (!product) throw new TRPCError({ code: "NOT_FOUND", message: "Produto não encontrado." });

        await db.update(products).set({ isActive: input.isActive }).where(eq(products.id, input.id));
        return { success: true, id: input.id, isActive: input.isActive };
      }),

    reorderProducts: adminAnyProcedure
      .input(z.object({ productIds: z.array(z.number().int().positive()).min(1).max(1000), segmentId: z.number().int().positive().optional() }))
      .mutation(async ({ input }) => {
        const uniqueProductIds = Array.from(new Set(input.productIds));
        if (uniqueProductIds.length !== input.productIds.length) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "A lista de produtos contém itens duplicados." });
        }
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });
        const rows = await db.select({ id: products.id }).from(products);
        const knownIds = new Set(rows.map((row) => row.id));
        if (uniqueProductIds.some((id) => !knownIds.has(id))) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "A lista de produtos está desatualizada. Recarregue a página e tente novamente." });
        }
        if (input.segmentId !== undefined) {
          const links = await db.select({ productId: productSegments.productId }).from(productSegments).where(eq(productSegments.segmentId, input.segmentId));
          const linkedIds = new Set(links.map((link) => link.productId));
          if (uniqueProductIds.some((id) => !linkedIds.has(id))) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Um produto não pertence ao segmento selecionado." });
          }
        }
        return reorderProducts(uniqueProductIds, input.segmentId);
      }),

    getProductPriceTiers: adminAnyProcedure
      .input(z.object({ productId: z.number().int().positive() }))
      .query(({ input }) => getProductPriceTiers(input.productId)),
    saveProductPriceTiers: adminAnyProcedure
      .input(z.object({
        productId: z.number().int().positive(),
        tiers: productPriceTiersSchema,
      }))
      .mutation(({ input }) => replaceProductPriceTiers(input.productId, input.tiers)),
    deleteMultipleProducts: adminAnyProcedure
      .input(z.object({ ids: z.array(z.number()) }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");
        
        if (input.ids.length === 0) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Nenhum produto selecionado" });
        }
        
        // Deletar produtos em lotes para evitar problemas
        const result = await Promise.all(
          input.ids.map(id => 
            db.delete(products).where(eq(products.id, id))
          )
        );
        return { deletedCount: input.ids.length };
      }),
    createProduct: adminAnyProcedure
      .input(z.object({
        name: z.string(),
        cardSubtitle: z.string().max(255).optional(),
        description: z.string().optional(),
        price: z.string(),
        pixPrice: z.string().optional(),
        cardPrice: z.string().optional(),
        maxInstallments: z.number().int().min(1).max(12).optional(),
        resellerPrice: z.string().optional(),
        segment: z.string(),
        imageUrl: z.string().optional(),
        imageKey: z.string().optional(),
        galleryUrls: z.string().optional(), // JSON array de URLs
        showArtworkUpload: z.boolean().optional(),
        artworkUploadMode: z.enum(["full", "logo", "hidden"]).optional(),
        calculationType: z.enum(["m2", "metro_linear", "pacote", "unidade"]).optional(),
        pricePerM2: z.string().optional(),
        pixPricePerM2: z.string().optional(),
        cardPricePerM2: z.string().optional(),
        resellerPricePerM2: z.string().optional(),
        minWidth: z.string().optional(),
        maxWidth: z.string().optional(),
        minHeight: z.string().optional(),
        maxHeight: z.string().optional(),
        // Logística
        weight: z.number().optional(),
        logisticsWidth: z.number().optional(),
        logisticsHeight: z.number().optional(),
        logisticsLength: z.number().optional(),
        allowMotoExpress: z.boolean().optional(),
        motoMaxWeightKg: z.number().nonnegative().optional(),
        motoMaxWidthM: z.number().nonnegative().optional(),
        motoMaxHeightM: z.number().nonnegative().optional(),
        motoMaxLengthM: z.number().nonnegative().optional(),
        motoMaxCartItems: z.number().int().nonnegative().optional(),
        carMaxWeightKg: z.number().nonnegative().optional(),
        allowedCarrierIds: z.array(z.number()).optional(),
        freeShippingRules: z.unknown().optional(),
        globalFreeShippingEligible: z.boolean().optional(),
        specifications: z.string().optional(), // JSON array de { label, value }
        tags: z.string().optional(), // JSON array de tags
        tagPosition: z.string().optional(), // Posição das tags no card
        cardDescription: z.string().max(180).optional(), // Texto comercial abaixo dos preços no card
        templateId: z.number().int().positive().nullable().optional(),
        priceTiers: productPriceTiersSchema.optional(),
        skipDefaultDeliveryOptions: z.boolean().optional(), // Duplicação usa exclusivamente os prazos do produto original
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");
        
        try {
          // Para m2 e metro_linear, o preco base nao e obrigatorio — usar 0 como fallback
          const effectivePrice = (input.price && input.price !== '' && !isNaN(Number(input.price)))
            ? input.price
            : '0';
          const [lastProduct] = await db.select({ displayOrder: products.displayOrder }).from(products).orderBy(desc(products.displayOrder)).limit(1);
          const nextDisplayOrder = Number(lastProduct?.displayOrder ?? -1) + 1;
          // Inserir produto
          const result = await db.insert(products).values({
            name: input.name,
            cardSubtitle: input.cardSubtitle?.trim() || null,
            description: input.description,
            price: effectivePrice as any,
            pixPrice: input.pixPrice ? input.pixPrice as any : effectivePrice as any,
            cardPrice: input.cardPrice ? input.cardPrice as any : effectivePrice as any,
            maxInstallments: input.maxInstallments ?? 12,
            resellerPrice: input.resellerPrice ? input.resellerPrice as any : null,
            segment: input.segment as any,
            imageUrl: input.imageUrl,
            imageKey: input.imageKey,
            galleryUrls: input.galleryUrls || null,
            artworkUploadMode: input.artworkUploadMode ?? (input.showArtworkUpload === false ? "hidden" : "full"),
            showArtworkUpload: input.showArtworkUpload ?? input.artworkUploadMode !== "hidden",
            calculationType: (input.calculationType || "unidade") as any,
            pricePerM2: input.pricePerM2 ? input.pricePerM2 as any : null,
            pixPricePerM2: input.pixPricePerM2 ? input.pixPricePerM2 as any : (input.pricePerM2 ? input.pricePerM2 as any : null),
            cardPricePerM2: input.cardPricePerM2 ? input.cardPricePerM2 as any : (input.pricePerM2 ? input.pricePerM2 as any : null),
            resellerPricePerM2: input.resellerPricePerM2 ? input.resellerPricePerM2 as any : null,
            minWidth: input.minWidth ? input.minWidth as any : null,
            maxWidth: input.maxWidth ? input.maxWidth as any : null,
            minHeight: input.minHeight ? input.minHeight as any : null,
            maxHeight: input.maxHeight ? input.maxHeight as any : null,
            weight: input.weight ?? null,
            displayOrder: nextDisplayOrder,
            width: input.logisticsWidth ?? null,
            height: input.logisticsHeight ?? null,
            length: input.logisticsLength ?? null,
            allowMotoExpress: input.allowMotoExpress ?? true,
            motoMaxWeightKg: input.motoMaxWeightKg ?? 10,
            motoMaxWidthM: input.motoMaxWidthM ?? 1,
            motoMaxHeightM: input.motoMaxHeightM ?? 1,
            motoMaxLengthM: input.motoMaxLengthM ?? 1,
            motoMaxCartItems: input.motoMaxCartItems ?? 1,
            carMaxWeightKg: input.carMaxWeightKg ?? 0,
            allowedCarriers: input.allowedCarrierIds && input.allowedCarrierIds.length > 0 ? JSON.stringify(input.allowedCarrierIds) : '[]',
            freeShippingRules: input.freeShippingRules !== undefined ? JSON.stringify(validateFreeShippingRules(input.freeShippingRules)) : '{}',
            globalFreeShippingEligible: input.globalFreeShippingEligible ?? true,
            specifications: input.specifications || null,
            tags: input.tags || null,
            tagPosition: input.tagPosition || "top-right",
            cardDescription: input.cardDescription?.trim() || null,
            templateId: input.templateId ?? null,
            isActive: true,
            isFeatured: false,
            featuredPosition: 0,
          } as any);
          
          const newProductId = resolveInsertedProductId(result);
          if (input.priceTiers !== undefined) {
            await replaceProductPriceTiers(newProductId, input.priceTiers);
          }
          const testProduct = input.skipDefaultDeliveryOptions ? null : await getProductByName('MODELO - Não Excluir');
          if (testProduct && testProduct.id) {
            try {
              await copyDeliveryOptionsFromProduct(testProduct.id, newProductId);
            } catch (e) {
              console.warn('Erro ao copiar prazos:', e);
            }
          }
          
          return { success: true, message: 'Produto criado com sucesso', id: newProductId };
        } catch (error) {
          console.error('Error creating product:', error);
          throw new Error(`Erro ao criar produto: ${error instanceof Error ? error.message : 'Erro desconhecido'}`);
        }
      }),
    setProductFeatured: adminAnyProcedure
      .input(z.object({ id: z.number().int().positive(), isFeatured: z.boolean() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

        const [product] = await db.select({
          id: products.id,
          isActive: products.isActive,
          isFeatured: products.isFeatured,
        }).from(products).where(eq(products.id, input.id)).limit(1);
        if (!product) throw new TRPCError({ code: "NOT_FOUND", message: "Produto não encontrado." });

        if (input.isFeatured) {
          if (!product.isActive) {
            throw new TRPCError({ code: "BAD_REQUEST", message: "Apenas produtos ativos podem ficar em destaque." });
          }
          if (!product.isFeatured) {
            const featuredProducts = await db.select({ id: products.id })
              .from(products)
              .where(eq(products.isFeatured, true));
            if (featuredProducts.length >= 12) {
              throw new TRPCError({ code: "BAD_REQUEST", message: "Você pode manter no máximo 12 produtos em destaque." });
            }
            await db.update(products)
              .set({ isFeatured: true, featuredPosition: featuredProducts.length + 1 })
              .where(eq(products.id, input.id));
          }
        } else {
          await db.update(products)
            .set({ isFeatured: false, featuredPosition: 0 })
            .where(eq(products.id, input.id));
        }

        return { success: true, isFeatured: input.isFeatured };
      }),
    reorderFeaturedProducts: adminAnyProcedure
      .input(z.object({ productIds: z.array(z.number().int().positive()).min(1).max(12) }))
      .mutation(async ({ input }) => {
        const uniqueProductIds = Array.from(new Set(input.productIds));
        if (uniqueProductIds.length !== input.productIds.length) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "A lista de destaques não pode conter produtos repetidos." });
        }

        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

        const featuredProducts = await db.select({
          id: products.id,
          isFeatured: products.isFeatured,
        }).from(products).where(eq(products.isFeatured, true));
        const featuredIds = new Set(featuredProducts.map((product) => product.id));
        if (uniqueProductIds.length !== featuredProducts.length) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "A ordem deve conter todos os produtos que estão em destaque." });
        }
        if (uniqueProductIds.some((id) => !featuredIds.has(id))) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "A ordem só pode incluir produtos que já estão em destaque." });
        }

        await db.transaction(async (tx) => {
          for (let index = 0; index < uniqueProductIds.length; index += 1) {
            const productId = uniqueProductIds[index];
            await tx.update(products)
              .set({ featuredPosition: index + 1 })
              .where(eq(products.id, productId));
          }
        });

        return { success: true, productIds: uniqueProductIds };
      }),
    getAllOrders: adminAnyProcedure
      .input(z.object({ workflow: z.enum(["prepress", "production"]).optional() }).optional())
      .query(({ ctx, input }) => {
      requireOrderOperationalAccess(ctx);
      return getAllOrders({ workflow: input?.workflow });
    }),
    getSalesDashboardSummary: adminAnyProcedure.query(async ({ ctx }) => {
      requireOrderOperationalAccess(ctx);
      const orders = await getAllOrders();
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });
      const today = new Date().toISOString().slice(0, 10);
      const now = Date.now();
      const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;
      const twoDaysFromNow = now + 2 * 24 * 60 * 60 * 1000;
      const terminalStatuses = new Set(["entregue", "finalizado", "cancelado"]);
      const todayOrders = orders.filter((order: any) => order.createdAt && new Date(order.createdAt).toISOString().slice(0, 10) === today);
      const paidOrders = orders.filter((order: any) => order.paymentStatus === "pago" && order.status !== "cancelado");
      const paidRevenue = paidOrders.reduce((total: number, order: any) => total + Number(order.totalPrice || 0), 0);
      const overdueOrders = orders.filter((order: any) => {
        const deadline = Number(order.deliveryDeadline || 0);
        return deadline > 0 && deadline < now && !terminalStatuses.has(order.status);
      });
      const dueSoonOrders = orders.filter((order: any) => {
        const deadline = Number(order.deliveryDeadline || 0);
        return deadline >= now && deadline <= twoDaysFromNow && !terminalStatuses.has(order.status);
      });
      const [clientRows, quotationRows] = await Promise.all([
        db.select({ id: clients.id, createdAt: clients.createdAt, totalOrders: clients.totalOrders }).from(clients),
        db.select({ convertedOrderId: quotations.convertedOrderId, status: quotations.status }).from(quotations),
      ]);
      const [commissionRows, abandonedCarts] = await Promise.all([
        db.select({ amount: sellerCommissions.commissionAmount }).from(sellerCommissions).where(eq(sellerCommissions.status, "a_pagar")),
        getAbandonedCartSummaries(),
      ]);
      const newClientRows = clientRows.filter((client) => client.createdAt && new Date(client.createdAt).getTime() >= thirtyDaysAgo);
      const recurringClientRows = clientRows.filter((client) => Number(client.totalOrders || 0) > 1);
      const eligibleQuotations = quotationRows.filter((quotation) => !["rascunho", "cancelado"].includes(quotation.status));
      const convertedQuotations = eligibleQuotations.filter((quotation) => quotation.convertedOrderId != null).length;
      const newOrderRows = orders.filter((order: any) => ["pagamento_aprovado", "pagamento_retirada"].includes(order.status));
      const openQuotations = quotationRows.filter((quotation) => !quotation.convertedOrderId && !["cancelado", "expirado"].includes(quotation.status)).length;
      const commissionPayable = commissionRows.reduce((total, row) => total + Number(row.amount || 0), 0);
      return {
        todayOrders: todayOrders.length,
        withProblems: orders.filter((order: any) => order.status === "com_problemas" || (order.prepressItems ?? []).some((item: any) => item.preProductionStatus === "nova_arte_reenviada")).length,
        inProduction: orders.filter((order: any) => order.status === "em_producao" || (order.prepressItems ?? []).some((item: any) => ["em_producao", "impresso"].includes(item.preProductionStatus))).length,
        readyToShip: orders.filter((order: any) => ["pronto_entrega", "pronto_retirada"].includes(order.status) || (order.prepressItems ?? []).some((item: any) => item.preProductionStatus === "acabamento_finalizado")).length,
        todayRevenue: todayOrders
          .filter((order: any) => order.paymentStatus === "pago")
          .reduce((total: number, order: any) => total + Number(order.totalPrice || 0), 0),
        averageTicket: paidOrders.length ? paidRevenue / paidOrders.length : 0,
        quotationConversionRate: eligibleQuotations.length ? (convertedQuotations / eligibleQuotations.length) * 100 : 0,
        newClientsLast30Days: newClientRows.length,
        newClientIds: newClientRows.map((client) => client.id),
        recurringClients: recurringClientRows.length,
        recurringClientIds: recurringClientRows.map((client) => client.id),
        overdueOrders: overdueOrders.length,
        overdueOrderIds: overdueOrders.map((order: any) => order.id),
        dueSoonOrders: dueSoonOrders.length,
        dueSoonOrderIds: dueSoonOrders.map((order: any) => order.id),
        newOrders: newOrderRows.length,
        openQuotations,
        commissionPayable,
        abandonedCarts: abandonedCarts.length,
      };
    }),
    getPrepressMenuIndicators: adminAnyProcedure.query(async ({ ctx }) => {
      requireOrderOperationalAccess(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });

      // A tela de Pré-Impressão exibe um cartão por pedido e usa o status
      // efetivo do pedido. Contar orderItems aqui fazia um pedido ainda em
      // Analisando receber badge de Arte Final Aprovada quando apenas um de
      // seus itens já estava aprovado.
      const orderRows = await db
        .select({
          orderId: orders.id,
          orderStatus: orders.status,
          paymentStatus: orders.paymentStatus,
          preProductionStatus: orders.preProductionStatus,
        })
        .from(orders);

      const newArtItemRows = await db
        .select({ orderId: orderItems.orderId, correctionAction: orderItems.correctionAction })
        .from(orderItems)
        .where(eq(orderItems.preProductionStatus, "nova_arte_reenviada"));
      const approvedItemRows = await db
        .select({ orderId: orderItems.orderId, correctionAction: orderItems.correctionAction })
        .from(orderItems)
        .where(eq(orderItems.preProductionStatus, "arte_final_aprovada"));
      const analyzingItemRows = await db
        .select({ orderId: orderItems.orderId, correctionAction: orderItems.correctionAction })
        .from(orderItems)
        .where(eq(orderItems.preProductionStatus, "liberado_analise"));
      const prepressItemRows = await db
        .select({ orderId: orderItems.orderId, preProductionStatus: orderItems.preProductionStatus, correctionAction: orderItems.correctionAction })
        .from(orderItems);
      const normalPrepressStatuses = new Set([
        "aguardando_liberacao_comercial",
        "liberado_analise",
        "nova_arte_reenviada",
        "ajustar_arte",
        "com_problemas",
        "arte_final_aprovada",
      ]);
      const ordersWithNormalPrepressItem = new Set(
        prepressItemRows
          .filter((item) => item.correctionAction !== "rework" && item.correctionAction !== "reworked" && item.preProductionStatus !== "refazendo_material" && normalPrepressStatuses.has(item.preProductionStatus ?? ""))
          .map((item) => item.orderId),
      );
      const ordersWithActiveRework = new Set(
        prepressItemRows
          .filter((item) => item.correctionAction === "rework" || item.preProductionStatus === "refazendo_material")
          .map((item) => item.orderId),
      );

      const completedOrderStatuses = new Set([
        "pronto_entrega",
        "pronto_retirada",
        "entregue",
        "cancelado",
      ]);
      const activePrepressOrders = orderRows.filter((order) => {
        const isOperationallyReleased = ["analisando", "com_problemas", "em_producao"].includes(order.orderStatus ?? "");
        return (order.paymentStatus === "pago" || isOperationallyReleased)
          && !completedOrderStatuses.has(order.orderStatus ?? "")
          && ordersWithNormalPrepressItem.has(order.orderId)
          && !ordersWithActiveRework.has(order.orderId);
      });

      const effectiveStatus = (order: typeof orderRows[number]) => {
        if (["pagamento_aprovado", "pagamento_retirada"].includes(order.orderStatus ?? "")) {
          return "aguardando_liberacao_comercial";
        }
        if (order.orderStatus === "em_producao") return "em_producao";
        if (order.orderStatus === "analisando" && order.preProductionStatus === "aguardando_liberacao_comercial") {
          return "liberado_analise";
        }
        return order.preProductionStatus || "liberado_analise";
      };

      const activePrepressOrderIds = new Set(activePrepressOrders.map((order) => order.orderId));
      const ordersWithNewArt = new Set(
        newArtItemRows
          .filter((item) => item.correctionAction !== "rework")
          .map((item) => item.orderId)
          .filter((orderId) => activePrepressOrderIds.has(orderId)),
      );
      const ordersWithApprovedItem = new Set(
        approvedItemRows
          .filter((item) => item.correctionAction !== "rework")
          .map((item) => item.orderId)
          .filter((orderId) => activePrepressOrderIds.has(orderId)),
      );
      const ordersWithAnalyzingItem = new Set(
        analyzingItemRows
          .filter((item) => item.correctionAction !== "rework")
          .map((item) => item.orderId)
          .filter((orderId) => activePrepressOrderIds.has(orderId)),
      );

      return {
        aguardandoLiberacaoComercial: activePrepressOrders.filter((order) => effectiveStatus(order) === "aguardando_liberacao_comercial").length,
        liberadoParaAnalise: activePrepressOrders.filter((order) =>
          ordersWithAnalyzingItem.has(order.orderId) || effectiveStatus(order) === "liberado_analise"
        ).length,
        novaArteRecebida: ordersWithNewArt.size,
        arteFinalAprovada: activePrepressOrders.filter((order) =>
          ordersWithApprovedItem.has(order.orderId)
          || ["arte_final_aprovada", "em_producao"].includes(effectiveStatus(order))
        ).length,
      };
    }),
    getOrderWithItems: adminAnyProcedure
      .input(z.object({ orderId: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const { orders: ordersTable, orderItems: orderItemsTable } = await import("../drizzle/schema.js");
        const { eq: eqOp, sql: sqlOp } = await import("drizzle-orm");
        const orderRows = await db.select().from(ordersTable).where(eqOp(ordersTable.id, input.orderId)).limit(1);
        const order = orderRows[0] ?? null;
        if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Pedido não encontrado" });
        const itemRows = await db.execute(
          sqlOp`SELECT oi.*, p.imageUrl as productImage, p.showArtworkUpload, p.artworkUploadMode, e.status as expeditionStatus, e.delivery_protocol as deliveryProtocol FROM orderItems oi LEFT JOIN products p ON oi.productId = p.id LEFT JOIN orderItemExpeditions e ON e.orderItemId = oi.id WHERE oi.orderId = ${input.orderId}`
        ) as any;
        const items = (itemRows[0] ?? []) as any[];
        // Buscar dados completos do cliente (customerAccount + endereço padrão)
        let customerData: any = null;
        if (order.customerId) {
          const customerRows = await db.execute(
            sqlOp`SELECT
              ca.id, ca.firstName, ca.lastName, ca.email, ca.phone, ca.cpfCnpj,
              COALESCE(addr.fullName, CONCAT(ca.firstName, ' ', ca.lastName)) as addrFullName,
              COALESCE(addr.phone, ca.phone) as addrPhone,
              COALESCE(addr.street, ca.addressStreet) as street,
              COALESCE(addr.number, ca.addressNumber) as number,
              COALESCE(addr.complement, ca.addressComplement) as complement,
              COALESCE(addr.neighborhood, ca.addressNeighborhood) as neighborhood,
              COALESCE(addr.city, ca.addressCity) as city,
              COALESCE(addr.state, ca.addressState) as state,
              COALESCE(addr.zipCode, ca.addressZipCode) as zipCode
            FROM customer_accounts ca
            LEFT JOIN customerAddresses addr ON addr.userId = ca.id AND addr.isDefault = 1
            WHERE ca.id = ${order.customerId}
            LIMIT 1`
          ) as any;
          customerData = (customerRows[0] ?? [])[0] ?? null;
        }
        return { order, items, customerData };
      }),
    getOrderItemDownloadMetadata: adminAnyProcedure
      .input(z.object({ orderId: z.number().int().positive(), orderItemId: z.number().int().positive() }))
      .query(async ({ input, ctx }) => {
        requireOrderOperationalAccess(ctx);
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const [row] = await db.select({
          orderId: orders.id,
          orderNumber: orders.orderNumber,
          orderItemId: orderItems.id,
          artFileUrl: orderItems.artFileUrl,
          productName: orderItems.productName,
          quantity: orderItems.quantity,
          customDimensions: orderItems.customDimensions,
          selectedAttributes: orderItems.selectedAttributes,
          variationSnapshot: orderItems.variationSnapshot,
          prazoName: orderItems.prazoName,
        })
          .from(orders)
          .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
          .where(and(eq(orders.id, input.orderId), eq(orderItems.id, input.orderItemId)))
          .limit(1);
        if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Arquivo do item não encontrado" });
        if (!row.artFileUrl) throw new TRPCError({ code: "NOT_FOUND", message: "Este item não possui arquivo" });
        const ripDetails = getRipDownloadDetails({
          productName: row.productName,
          customDimensions: row.customDimensions,
          selectedAttributes: row.selectedAttributes,
          variationSnapshot: row.variationSnapshot,
          prazoName: row.prazoName,
          itemQuantity: row.quantity,
        });
        const originalFileName = originalFileNameFromUrl(row.artFileUrl);
        const fileName = buildRipDownloadName({
          orderId: row.orderNumber || row.orderId,
          productName: ripDetails.productName,
          dimensions: ripDetails.dimensions,
          specificationParts: ripDetails.specificationParts,
          quantity: ripDetails.quantity,
          originalFileName,
          sourceUrl: row.artFileUrl,
        });
        return { downloadUrl: row.artFileUrl, fileName, originalFileName };
      }),
    deleteOrder: adminAnyProcedure
      .input(z.object({ orderId: z.number() }))
      .mutation(async ({ input }) => {
        const { orders: ordersTable, orderItems, orderStatusHistory } = await import("../drizzle/schema.js");
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        await db.delete(orderStatusHistory).where(eq(orderStatusHistory.orderId, input.orderId));
        await db.delete(orderItems).where(eq(orderItems.orderId, input.orderId));
        await db.delete(ordersTable).where(eq(ordersTable.id, input.orderId));
        return { success: true };
      }),
    updateOrderStatus: adminAnyProcedure
      .input(z.object({
        orderId: z.number(),
        newStatus: z.enum(["pagamento_aprovado", "pagamento_retirada", "liberado_para_analise", "analisando", "com_problemas", "em_producao", "pronto_entrega", "pronto_retirada", "saiu_entrega", "em_transporte", "entregue", "cancelado"]),
        notes: z.string().optional(),
        deliveryProtocol: z.object({ pickupType: z.enum(["cliente", "terceiros"]), responsibleName: z.string().min(1), cpf: z.string().min(1), relationship: z.string().optional(), deliveredAt: z.string() }).optional(),
        refundDetails: z.object({
          refundMethod: z.enum(["pix", "cartao_credito", "dinheiro", "credito_loja"]),
          transactionCode: z.string().trim().min(1),
          reason: z.string().trim().min(1),
        }).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        requireOrderOperationalAccess(ctx);
        const adminUser = (ctx as any).adminUser;
        return await updateOrderStatus(input.orderId, input.newStatus, input.notes, {
          id: adminUser?.adminId ?? adminUser?.id,
          name: adminUser?.name,
        }, input.deliveryProtocol, input.refundDetails);
      }),
    updatePreProductionStatus: adminAnyProcedure
      .input(z.object({
        orderItemId: z.number(),
        preProductionStatus: z.enum(["liberado_analise", "ajustar_arte", "aguardando_reenvio_arquivo", "aguardando_aprovacao_cliente", "arte_final_aprovada", "nova_arte_reenviada", "em_producao", "impresso", "acabamento_finalizado", "pronto_entrega", "pronto_retirada", "saiu_entrega", "em_transporte", "entregue", "refazendo_material"]),
        adminOverride: z.boolean().optional(),
        deliveryProtocol: z.object({ pickupType: z.enum(["cliente", "terceiros"]), responsibleName: z.string().min(1), cpf: z.string().min(1), relationship: z.string().optional(), deliveredAt: z.string() }).optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        requireOrderOperationalAccess(ctx);
        const adminUser = (ctx as any).adminUser;
        const isAdministrator = adminUser && ["admin", "superadmin"].includes(adminUser.role) && adminUser.accountScope !== "operator";
        if (input.adminOverride && !isAdministrator) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Somente Admin ou Superadmin pode alterar o status de um item já enviado." });
        }
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const { orderItems: orderItemsT, orderItemExpeditions: orderItemExpeditionsT, orderItemLogs: orderItemLogsT, orders: ordersT, customerAccounts, users } = await import("../drizzle/schema.js");
        const isRework = input.preProductionStatus === "refazendo_material";
        if (input.preProductionStatus === "entregue" && (!input.deliveryProtocol?.responsibleName?.trim() || !input.deliveryProtocol.cpf?.trim() || (input.deliveryProtocol.pickupType === "terceiros" && !input.deliveryProtocol.relationship?.trim()))) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "A confirmação de entrega exige tipo de retirada, nome, CPF e relação quando for retirada por terceiros." });
        }
        const [targetItem] = await db.select({ id: orderItemsT.id, orderId: orderItemsT.orderId, productName: orderItemsT.productName })
          .from(orderItemsT)
          .where(eq(orderItemsT.id, input.orderItemId))
          .limit(1);
        if (!targetItem) throw new TRPCError({ code: "NOT_FOUND", message: "Item do pedido não encontrado." });

        // Refação reabre somente este item na fila de Pré-impressão. O estado
        // operacional permanece liberado_analise e a flag separada mantém a tag
        // vermelha sem contaminar os demais itens do pedido.
        await db.update(orderItemsT)
          .set({
            preProductionStatus: isRework ? "refazendo_material" : input.preProductionStatus,
            ...(isRework ? { correctionAction: "rework", reprintRequired: true } : { correctionAction: null }),
          } as any)
          .where(eq(orderItemsT.id, input.orderItemId));

        if (input.preProductionStatus === "entregue" && input.deliveryProtocol) {
          const protocol = {
            ...input.deliveryProtocol,
            deliveredAt: new Date().toISOString(),
            deliveredBy: (ctx as any).adminUser?.name?.trim() || "Sistema",
          };
          await db.update(orderItemExpeditionsT)
            .set({ status: "entregue", deliveryProtocol: JSON.stringify(protocol) } as any)
            .where(eq(orderItemExpeditionsT.orderItemId, input.orderItemId));
          await db.insert(orderItemLogsT).values({
            orderItemId: input.orderItemId,
            orderId: targetItem.orderId,
            action: "Entrega do item confirmada",
            details: JSON.stringify(protocol),
            operatorName: protocol.deliveredBy,
            createdAt: Date.now(),
          } as any);
          const siblingItems = await db.select({ preProductionStatus: orderItemsT.preProductionStatus })
            .from(orderItemsT)
            .where(eq(orderItemsT.orderId, targetItem.orderId));
          if (siblingItems.length > 0 && siblingItems.every((item) => item.preProductionStatus === "entregue")) {
            await db.update(ordersT)
              .set({ status: "entregue", deliveryProtocol: JSON.stringify(protocol), updatedAt: new Date() } as any)
              .where(eq(ordersT.id, targetItem.orderId));
          }
        }

        if (isRework) {
          await db.update(orderItemExpeditionsT)
            .set({ status: "aguardando_expedicao", etiquetaImpressa: false, labelPrintCount: 0, labelLastPrintedAt: null, deliveryProtocol: null } as any)
            .where(eq(orderItemExpeditionsT.orderItemId, input.orderItemId));
          await db.update(ordersT)
            .set({ status: "em_producao", productionStatus: "pendente", updatedAt: new Date() } as any)
            .where(eq(ordersT.id, targetItem.orderId));

          try {
            const [orderRow] = await db.select().from(ordersT).where(eq(ordersT.id, targetItem.orderId)).limit(1);
            let recipientEmail: string | null = (orderRow as any)?.guestEmail ?? null;
            let recipientName = String((orderRow as any)?.guestName || "Cliente").split(" ")[0];
            if (!recipientEmail && (orderRow as any)?.customerId) {
              const [customer] = await db.select({ email: customerAccounts.email, firstName: customerAccounts.firstName })
                .from(customerAccounts).where(eq(customerAccounts.id, (orderRow as any).customerId)).limit(1);
              recipientEmail = customer?.email ?? null;
              recipientName = customer?.firstName || recipientName;
            }
            if (!recipientEmail && (orderRow as any)?.userId) {
              const [user] = await db.select({ email: users.email, name: users.name })
                .from(users).where(eq(users.id, (orderRow as any).userId)).limit(1);
              recipientEmail = user?.email ?? null;
              recipientName = (user?.name || recipientName).split(" ")[0];
            }
            if (recipientEmail && orderRow) {
              const orderNumber = String((orderRow as any).orderNumber || orderRow.id);
              const siteUrl = process.env.VITE_SITE_URL || "https://mariaimprime.com.br";
              const trackUrl = (orderRow as any).guestToken
                ? `${siteUrl}/pedido/acompanhar/${(orderRow as any).guestToken}`
                : `${siteUrl}/pedido/${orderRow.id}`;
              const { sendMaterialReworkEmail } = await import("./emailService.js");
              const subject = `Atualização do item ${targetItem.productName || "do pedido"} — Pedido #${orderNumber}`;
              const result = await sendMaterialReworkEmail(recipientEmail, recipientName, orderNumber, String(targetItem.productName || `Item #${input.orderItemId}`), trackUrl);
              await addEmailToHistory({
                orderId: targetItem.orderId,
                orderItemId: input.orderItemId,
                recipientEmail,
                recipientName,
                emailType: "other",
                subject,
                templateName: "sendMaterialReworkEmail",
                status: result.success ? "sent" : "failed",
                errorMessage: result.success ? null : result.error,
              });
            }
          } catch (notificationError) {
            console.error("[EMAIL] Erro ao avisar refação do item:", notificationError);
          }
        }
        return { success: true, rework: isRework };
      }),
    // ── Gatilho de Produção: dispara os 3 status de uma vez quando operador clica em Salvar com Arte Final Aprovada ──
    triggerProductionStart: adminAnyProcedure
      .input(z.object({
        orderItemId: z.number(),
        orderId: z.number().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        requireOrderOperationalAccess(ctx);
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const { orderItems: orderItemsT, orders: ordersT, orderItemLogs: orderItemLogsT, orderArtPreviews: orderArtPreviewsT } = await import("../drizzle/schema.js");
        const [targetItemBefore] = await db.select({ id: orderItemsT.id, orderId: orderItemsT.orderId, productName: orderItemsT.productName, artFileUrl: orderItemsT.artFileUrl, preProductionStatus: orderItemsT.preProductionStatus, correctionAction: orderItemsT.correctionAction, reprintRequired: orderItemsT.reprintRequired })
          .from(orderItemsT).where(eq(orderItemsT.id, input.orderItemId)).limit(1);
        if (!targetItemBefore) throw new TRPCError({ code: "NOT_FOUND", message: "Item do pedido não encontrado." });
        if (input.orderId !== undefined && targetItemBefore.orderId !== input.orderId) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "O item selecionado não pertence ao pedido informado." });
        }
        const targetOrderId = targetItemBefore.orderId;
        const isEnteringProduction = targetItemBefore.preProductionStatus !== "em_producao";
        if (isEnteringProduction && targetItemBefore.artFileUrl) {
          const [existingApprovedPreview] = await db.select({ id: orderArtPreviewsT.id })
            .from(orderArtPreviewsT)
            .where(and(
              eq(orderArtPreviewsT.orderId, targetOrderId),
              eq(orderArtPreviewsT.orderItemId, input.orderItemId),
              inArray(orderArtPreviewsT.status, ["arte_final_aprovada", "arte_final_aprovada_pelo_cliente", "aprovada", "approved"]),
            ))
            .orderBy(desc(orderArtPreviewsT.createdAt))
            .limit(1);
          if (!existingApprovedPreview) {
            await db.insert(orderArtPreviewsT).values({
              orderId: targetOrderId,
              orderItemId: input.orderItemId,
              imageUrl: targetItemBefore.artFileUrl,
              imageKey: `legacy-order-item-${input.orderItemId}`,
              uploadedBy: (ctx as any).adminUser?.adminId ?? (ctx as any).adminUser?.id ?? 0,
              notes: "Arte final preservada automaticamente no envio para produção.",
              status: "arte_final_aprovada",
            } as any);
          }
        }
        // 1. Produzir Item libera somente o item selecionado para a fila de produção.
        // Os demais itens do mesmo pedido permanecem exatamente em seu estágio atual.
        await db.update(orderItemsT)
          .set({
            preProductionStatus: "em_producao",
            correctionAction: targetItemBefore.correctionAction === "rework" ? "reworked" : null,
            reprintRequired: Boolean(targetItemBefore.reprintRequired) || targetItemBefore.correctionAction === "rework",
          } as any)
          .where(eq(orderItemsT.id, input.orderItemId));
        // 2. O status macro só avança quando todos os itens chegaram à produção.
        const allItemsOfOrder = await db.select({ id: orderItemsT.id, preProductionStatus: orderItemsT.preProductionStatus })
          .from(orderItemsT)
          .where(eq(orderItemsT.orderId, targetOrderId));
        const productionStages = allItemsOfOrder.map((item) => item.preProductionStatus);
        // Itens que já avançaram para pronto/entrega continuam contando como
        // encaminhados. Assim, o último item enviado não mantém o pedido em
        // "Analisando" apenas porque outro item já estava pronto.
        const allItemsInProduction = productionStages.length > 0 && productionStages.every((status) =>
          ["em_producao", "impresso", "acabamento_finalizado", "pronto_entrega", "pronto_retirada", "saiu_entrega", "em_transporte", "entregue"].includes(status ?? ""),
        );
        const productionStageRank: Record<string, number> = { em_producao: 0, impresso: 1, acabamento_finalizado: 2 };
        const lowestStage = allItemsInProduction
          ? Math.min(...productionStages.map((status) => productionStageRank[status ?? "em_producao"] ?? 0))
          : 0;
        const productionStatus = allItemsInProduction
          ? (["pendente", "impresso", "acabamento_finalizado"] as const)[lowestStage]
          : "pendente";
        await db.update(ordersT)
          .set({ status: allItemsInProduction ? "em_producao" : "analisando", productionStatus } as any)
          .where(eq(ordersT.id, targetOrderId));
        await recordProductionStatusHistory(
          targetOrderId,
          null,
          "pendente",
          { id: (ctx as any).adminUser?.adminId ?? (ctx as any).adminUser?.id, name: (ctx as any).adminUser?.name },
          allItemsInProduction
            ? "Todos os itens foram liberados; pedido encaminhado para a produção."
            : "Item liberado individualmente; os demais itens continuam em suas etapas atuais.",
        );
        // 3. Registrar log de auditoria
        try {
          const operatorName = (ctx as any).adminUser?.name ?? "Operador";
          await db.insert(orderItemLogsT).values({
            orderItemId: input.orderItemId,
            orderId: targetOrderId,
            action: "Iniciou produção",
            operatorName,
            createdAt: Date.now(),
          } as any);
        } catch (logErr) {
          console.error("[LOG] Erro ao registrar log de produção:", logErr);
        }
        // O aviso é específico do item e não pode impedir a mudança de status
        // caso o provedor de e-mail esteja indisponível.
        try {
          if (!isEnteringProduction) return { success: true };
          const { customerAccounts, users } = await import("../drizzle/schema.js");
          const { sendProductionStartedEmail } = await import("./emailService.js");
          const [orderRow] = await db.select().from(ordersT).where(eq(ordersT.id, targetOrderId)).limit(1);
          const itemRow = targetItemBefore;
          if (orderRow && itemRow) {
            let recipientEmail: string | null = null;
            let recipientName = String((orderRow as any).guestName || "Cliente").split(" ")[0];
            if ((orderRow as any).customerId) {
              const [customer] = await db.select({ email: customerAccounts.email, firstName: customerAccounts.firstName })
                .from(customerAccounts).where(eq(customerAccounts.id, (orderRow as any).customerId)).limit(1);
              recipientEmail = customer?.email ?? null;
              recipientName = customer?.firstName || recipientName;
            }
            if (!recipientEmail && (orderRow as any).userId) {
              const [user] = await db.select({ email: users.email, name: users.name }).from(users).where(eq(users.id, (orderRow as any).userId)).limit(1);
              recipientEmail = user?.email ?? null;
              recipientName = (user?.name || recipientName).split(" ")[0];
            }
            if (!recipientEmail) recipientEmail = (orderRow as any).guestEmail ?? null;
            if (recipientEmail) {
              const orderNumber = String((orderRow as any).orderNumber || orderRow.id);
              const siteUrl = process.env.VITE_SITE_URL || "https://graficaapp-uwgro8uv.manus.space";
              const trackUrl = (orderRow as any).guestToken
                ? `${siteUrl}/pedido/acompanhar/${(orderRow as any).guestToken}`
                : `${siteUrl}/pedido/${orderRow.id}`;
              const subject = "Seu produto entrou em produção! 🚀";
              const result = await sendProductionStartedEmail(recipientEmail, recipientName, orderNumber, String(itemRow.productName || `Item #${input.orderItemId}`), trackUrl);
              await addEmailToHistory({
                orderId: targetOrderId,
                orderItemId: input.orderItemId,
                recipientEmail,
                recipientName,
                emailType: "production_started",
                subject,
                templateName: "sendProductionStartedEmail",
                status: result.success ? "sent" : "failed",
                errorMessage: result.success ? null : result.error,
              });
            }
          }
        } catch (emailErr) {
          console.error("[EMAIL] Erro ao avisar início de produção:", emailErr);
        }
        return { success: true };
      }),

    updateProductionStatus: adminAnyProcedure
      .input(z.object({
        orderId: z.number(),
        orderItemId: z.number().optional(),
        productionStatus: z.enum(["pendente", "impresso", "acabamento_finalizado"]),
      }))
      .mutation(async ({ input, ctx }) => {
        requireOrderOperationalAccess(ctx);
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const { orders: ordersT, orderItems: orderItemsT, orderItemLogs: orderItemLogsT, orderItemExpeditions: orderItemExpeditionsT } = await import("../drizzle/schema.js");
        const [order] = await db.select({ productionStatus: ordersT.productionStatus, shippingMethod: ordersT.shippingMethod, deliveryStreet: ordersT.deliveryStreet, status: ordersT.status }).from(ordersT).where(eq(ordersT.id, input.orderId)).limit(1);
        const previousProductionStatus = order?.productionStatus ?? "pendente";
        const isPickupOrder = order?.shippingMethod === "pickup" || order?.shippingMethod === "retirada" || !order?.deliveryStreet;
        const readyItemStatus = isPickupOrder ? "pronto_retirada" : "pronto_entrega";
        // O item permanece em acabamento_finalizado até a conclusão do pedido.
        // O status pronto_retirada/pronto_entrega é do pedido, não substitui a
        // etapa individual, pois a expedição usa essa etapa para liberar a etiqueta.
        const targetItemStatus = input.productionStatus === "acabamento_finalizado"
          ? "acabamento_finalizado"
          : ({ pendente: "em_producao", impresso: "impresso" }[input.productionStatus]);
        let nextOrderProductionStatus = input.productionStatus;
        let nextOrderStatus = order?.status;
        if (input.orderItemId) {
          const [targetItem] = await db.select({ id: orderItemsT.id }).from(orderItemsT)
            .where(and(eq(orderItemsT.id, input.orderItemId), eq(orderItemsT.orderId, input.orderId))).limit(1);
          if (!targetItem) throw new TRPCError({ code: "NOT_FOUND", message: "Item do pedido não encontrado." });
          await db.update(orderItemsT).set({ preProductionStatus: targetItemStatus } as any).where(eq(orderItemsT.id, input.orderItemId));
          const itemStatuses = await db.select({ preProductionStatus: orderItemsT.preProductionStatus }).from(orderItemsT).where(eq(orderItemsT.orderId, input.orderId));
          const allItemsInProduction = itemStatuses.length > 0 && itemStatuses.every((item) => ["em_producao", "impresso", "acabamento_finalizado", "pronto_entrega", "pronto_retirada"].includes(item.preProductionStatus ?? ""));
          const stageRank: Record<string, number> = { em_producao: 0, impresso: 1, acabamento_finalizado: 2, pronto_entrega: 2, pronto_retirada: 2 };
          const lowestStage = allItemsInProduction ? Math.min(...itemStatuses.map((item) => stageRank[item.preProductionStatus ?? "em_producao"] ?? 0)) : 0;
          const allItemsReady = itemStatuses.length > 0 && itemStatuses.every((item) => ["acabamento_finalizado", readyItemStatus].includes(item.preProductionStatus ?? ""));
          nextOrderProductionStatus = allItemsInProduction ? (["pendente", "impresso", "acabamento_finalizado"] as const)[lowestStage] : "pendente";
          nextOrderStatus = allItemsReady ? readyItemStatus : allItemsInProduction ? "em_producao" : "analisando";
        }
        await db.update(ordersT)
          .set({ productionStatus: nextOrderProductionStatus, ...(nextOrderStatus ? { status: nextOrderStatus } : {}) } as any)
          .where(eq(ordersT.id, input.orderId));
        if (previousProductionStatus !== nextOrderProductionStatus) {
          await recordProductionStatusHistory(
            input.orderId,
            previousProductionStatus,
            nextOrderProductionStatus,
            { id: (ctx as any).adminUser?.adminId ?? (ctx as any).adminUser?.id, name: (ctx as any).adminUser?.name },
            input.orderItemId ? `Status do item #${input.orderItemId} atualizado para ${input.productionStatus}.` : `Status de Produção atualizado para ${input.productionStatus}.`,
          );
        }
        const allOrderItems = await db.select({ id: orderItemsT.id }).from(orderItemsT).where(eq(orderItemsT.orderId, input.orderId));
        const [firstItem] = allOrderItems;
        if (input.productionStatus === "acabamento_finalizado") {
          // O pedido permanece em Acabamento Finalizado até a conferência física.
          // Cada item recebe sua fila de expedição para impressão de etiqueta e
          // atualização individual por QR Code, sem pular diretamente para entrega.
          const finishedItems = input.orderItemId ? allOrderItems.filter((item) => item.id === input.orderItemId) : allOrderItems;
          await Promise.all(finishedItems.map((item) =>
            db.insert(orderItemExpeditionsT).values({
              orderId: input.orderId,
              orderItemId: item.id,
              status: "aguardando_expedicao",
              labelPrintCount: 0,
            } as any).onDuplicateKeyUpdate({ set: { status: "aguardando_expedicao" } as any }),
          ));
        }
        if (firstItem) {
          await db.insert(orderItemLogsT).values({
            orderItemId: input.orderItemId ?? firstItem.id,
            orderId: input.orderId,
            action: input.productionStatus === "acabamento_finalizado"
              ? "Produção: Acabamento finalizado — itens disponíveis para expedição e etiqueta QR Code"
              : `Produção: ${input.productionStatus === "impresso" ? "Impresso" : "Pendente"}`,
            operatorName: (ctx as any).adminUser?.name ?? "Operador",
            createdAt: Date.now(),
          } as any);
        }
        return { success: true };
      }),
    getProductionStatusHistory: adminAnyProcedure
      .input(z.object({ orderId: z.number().optional() }).optional())
      .query(async ({ input, ctx }) => {
        requireOrderOperationalAccess(ctx);
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });
        const fields = {
          id: orderProductionStatusHistory.id,
          orderId: orderProductionStatusHistory.orderId,
          previousStatus: orderProductionStatusHistory.previousStatus,
          newStatus: orderProductionStatusHistory.newStatus,
          changedBy: orderProductionStatusHistory.changedBy,
          changedByName: orderProductionStatusHistory.changedByName,
          notes: orderProductionStatusHistory.notes,
          createdAt: orderProductionStatusHistory.createdAt,
          orderNumber: orders.orderNumber,
          deliveryFullName: orders.deliveryFullName,
        };
        const query = db.select(fields)
          .from(orderProductionStatusHistory)
          .leftJoin(orders, eq(orderProductionStatusHistory.orderId, orders.id));
        if (input?.orderId) {
          return query.where(eq(orderProductionStatusHistory.orderId, input.orderId)).orderBy(desc(orderProductionStatusHistory.createdAt));
        }
        return query.orderBy(desc(orderProductionStatusHistory.createdAt)).limit(200);
      }),
    deleteProductionStatusHistory: adminAnyProcedure
      .input(z.object({ id: z.number().int().positive() }))
      .mutation(async ({ ctx, input }) => {
        const adminUser = (ctx as any).adminUser;
        if (!adminUser || !["admin", "superadmin"].includes(adminUser.role)) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Apenas Admin ou Super Admin podem excluir registros do Histórico de Status de Produção." });
        }
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });
        const [entry] = await db.select({ id: orderProductionStatusHistory.id }).from(orderProductionStatusHistory).where(eq(orderProductionStatusHistory.id, input.id)).limit(1);
        if (!entry) throw new TRPCError({ code: "NOT_FOUND", message: "Registro do Histórico de Status de Produção não encontrado." });
        await db.delete(orderProductionStatusHistory).where(eq(orderProductionStatusHistory.id, input.id));
        return { success: true };
      }),
    updateProduct: adminAnyProcedure
      .input(z.object({
        id: z.number(),
        name: z.string(),
        cardSubtitle: z.string().max(255).optional(),
        description: z.string().optional(),
        price: z.string(),
        pixPrice: z.string().optional(),
        cardPrice: z.string().optional(),
        maxInstallments: z.number().int().min(1).max(12).optional(),
        resellerPrice: z.string().optional(),
        segment: z.string(),
        imageUrl: z.string().optional(),
        imageKey: z.string().optional(),
        galleryUrls: z.string().optional(), // JSON array de URLs
        showArtworkUpload: z.boolean().optional(),
        artworkUploadMode: z.enum(["full", "logo", "hidden"]).optional(),
        calculationType: z.enum(["m2", "metro_linear", "pacote", "unidade"]).optional(),
        pricePerM2: z.string().optional(),
        pixPricePerM2: z.string().optional(),
        cardPricePerM2: z.string().optional(),
        resellerPricePerM2: z.string().optional(),
        minWidth: z.string().optional(),
        maxWidth: z.string().optional(),
        minHeight: z.string().optional(),
        maxHeight: z.string().optional(),
        specifications: z.string().optional(), // JSON array de { label, value }
        tags: z.string().optional(), // JSON array de tags
        tagPosition: z.string().optional(), // Posição das tags no card
        cardDescription: z.string().max(180).optional(), // Texto comercial abaixo dos preços no card
        templateId: z.number().int().positive().nullable().optional(),
        priceTiers: productPriceTiersSchema.optional(),
        // Campos de logística
        weight: z.number().optional(),
        logisticsWidth: z.number().optional(),
        logisticsHeight: z.number().optional(),
        logisticsLength: z.number().optional(),
        allowMotoExpress: z.boolean().optional(),
        motoMaxWeightKg: z.number().nonnegative().optional(),
        motoMaxWidthM: z.number().nonnegative().optional(),
        motoMaxHeightM: z.number().nonnegative().optional(),
        motoMaxLengthM: z.number().nonnegative().optional(),
        motoMaxCartItems: z.number().int().nonnegative().optional(),
        carMaxWeightKg: z.number().nonnegative().optional(),
        allowedCarrierIds: z.array(z.number()).optional(),
        freeShippingRules: z.unknown().optional(),
        globalFreeShippingEligible: z.boolean().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");
        
        const updateData: any = {
          name: input.name,
          cardSubtitle: input.cardSubtitle !== undefined ? (input.cardSubtitle.trim() || null) : undefined,
          description: input.description,
          price: input.price as any,
          pixPrice: input.pixPrice !== undefined ? (input.pixPrice ? parseFloat(input.pixPrice) : null) : undefined,
          cardPrice: input.cardPrice !== undefined ? (input.cardPrice ? parseFloat(input.cardPrice) : null) : undefined,
          maxInstallments: input.maxInstallments ?? undefined,
          resellerPrice: input.resellerPrice !== undefined ? (input.resellerPrice ? parseFloat(input.resellerPrice) : null) : undefined,
          segment: input.segment as any,
          imageUrl: input.imageUrl,
          imageKey: input.imageKey,
          galleryUrls: input.galleryUrls !== undefined ? input.galleryUrls : undefined,
        };

        // Adicionar campos de m² se fornecidos
        if (input.calculationType) updateData.calculationType = input.calculationType;
        if (input.pricePerM2) updateData.pricePerM2 = parseFloat(input.pricePerM2);
        if (input.pixPricePerM2 !== undefined) updateData.pixPricePerM2 = input.pixPricePerM2 ? parseFloat(input.pixPricePerM2) : null;
        if (input.cardPricePerM2 !== undefined) updateData.cardPricePerM2 = input.cardPricePerM2 ? parseFloat(input.cardPricePerM2) : null;
        if (input.resellerPricePerM2 !== undefined) updateData.resellerPricePerM2 = input.resellerPricePerM2 ? parseFloat(input.resellerPricePerM2) : null;
        if (input.minWidth) updateData.minWidth = parseFloat(input.minWidth);
        if (input.maxWidth) updateData.maxWidth = parseFloat(input.maxWidth);
        if (input.minHeight) updateData.minHeight = parseFloat(input.minHeight);
        if (input.maxHeight) updateData.maxHeight = parseFloat(input.maxHeight);
        if (input.specifications !== undefined) updateData.specifications = input.specifications || null;
        if (input.tags !== undefined) updateData.tags = input.tags || null;
        if (input.tagPosition !== undefined) updateData.tagPosition = input.tagPosition || "top-right";
        if (input.cardDescription !== undefined) updateData.cardDescription = input.cardDescription.trim() || null;
        if (input.templateId !== undefined) updateData.templateId = input.templateId;
        if (input.showArtworkUpload !== undefined) updateData.showArtworkUpload = input.showArtworkUpload;
        if (input.artworkUploadMode !== undefined) {
          updateData.artworkUploadMode = input.artworkUploadMode;
          updateData.showArtworkUpload = input.artworkUploadMode !== "hidden";
        }
        // Campos de logística
        if (input.weight !== undefined) updateData.weight = input.weight;
        if (input.logisticsWidth !== undefined) updateData.width = input.logisticsWidth;
        if (input.logisticsHeight !== undefined) updateData.height = input.logisticsHeight;
        if (input.logisticsLength !== undefined) updateData.length = input.logisticsLength;
        if (input.allowMotoExpress !== undefined) updateData.allowMotoExpress = input.allowMotoExpress;
        if (input.motoMaxWeightKg !== undefined) updateData.motoMaxWeightKg = input.motoMaxWeightKg;
        if (input.motoMaxWidthM !== undefined) updateData.motoMaxWidthM = input.motoMaxWidthM;
        if (input.motoMaxHeightM !== undefined) updateData.motoMaxHeightM = input.motoMaxHeightM;
        if (input.motoMaxLengthM !== undefined) updateData.motoMaxLengthM = input.motoMaxLengthM;
        if (input.motoMaxCartItems !== undefined) updateData.motoMaxCartItems = input.motoMaxCartItems;
        if (input.carMaxWeightKg !== undefined) updateData.carMaxWeightKg = input.carMaxWeightKg;
        if (input.allowedCarrierIds !== undefined) updateData.allowedCarriers = JSON.stringify(input.allowedCarrierIds);
        if (input.freeShippingRules !== undefined) updateData.freeShippingRules = JSON.stringify(validateFreeShippingRules(input.freeShippingRules));
        if (input.globalFreeShippingEligible !== undefined) updateData.globalFreeShippingEligible = input.globalFreeShippingEligible;
        
        const result = await db.update(products)
          .set(updateData)
          .where(eq(products.id, input.id));
        if (input.priceTiers !== undefined) {
          await replaceProductPriceTiers(input.id, input.priceTiers);
        }
        return result;
      }),
    deleteProduct: adminAnyProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new Error("Database not available");
        
        const result = await db.delete(products)
          .where(eq(products.id, input.id));
        return result;
      }),
  }),

  // Orders - Cliente e Produção
  orders: router({
    getMyOrders: protectedProcedure.query(({ ctx }) => getOrdersByClient(ctx.user.id)),
    getOrderById: protectedProcedure
      .input(z.object({ id: z.number() }))
      .query(({ input }) => getOrderById(input.id)),
    // NOTA: Procedure createOrder antiga removida.
    // Use a procedure checkout.createOrder no router checkout para criar pedidos com status correto.
    // A nova procedure respeita o método de pagamento para definir o status inicial:
    // - pagamento_retirada para "Pagar na Retirada"
    // - aguardando_pagamento para PIX/Cartão, até a confirmação real do provedor
    // A liquidação aprovada encaminha o pedido para "analisando".
  }),

  // Variations - Procedimentos públicos para obter variações
  variations: router({
    getByProduct: publicProcedure
      .input(z.object({ productId: z.number() }))
      .query(async ({ input }) => {
        return await getProductVariationConfiguration(input.productId);
      }),
    getGlobal: publicProcedure
      .query(async () => {
        return await getGlobalVariationTypesWithOptions();
      }),
  }),

  // Admin - Gerenciar variações
  adminVariations: router({
    createType: adminAnyProcedure
      .input(z.object({
        productId: z.number().nullable(),
        type: z.enum(["material", "acabamento"]),
        name: z.string(),
        isRequired: z.boolean().default(true),
      }))
      .mutation(async ({ input }) => {
        return await createVariationType({
          productId: input.productId as any,
          type: input.type,
          name: input.name,
          isRequired: input.isRequired,
        });
      }),
    createOption: adminAnyProcedure
      .input(z.object({
        variationTypeId: z.number(),
        name: z.string(),
        description: z.string().optional(),
        priceModifier: z.string().default("0"),
        calculationType: z.enum(["unit", "m2", "linear", "package"]).default("unit"),
      }))
      .mutation(async ({ input }) => {
        return await createVariationOption({
          variationTypeId: input.variationTypeId,
          name: input.name,
          description: input.description,
          priceModifier: input.priceModifier as any,
          calculationType: input.calculationType,
        });
      }),
    updateType: adminAnyProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().optional(),
        slug: z.string().optional(),
        description: z.string().optional(),
        selectionType: z.enum(["radio", "checkbox", "select", "cards", "chips"]).optional(),
        visualType: z.string().optional(),
        order: z.number().optional(),
        isRequired: z.boolean().optional(),
        isActive: z.boolean().optional(),
      }))
      .mutation(async ({ input }) => {
        const { id, ...data } = input;
        return await updateVariationType(id, data as any);
      }),
    deleteType: adminAnyProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        return await deleteVariationType(input.id);
      }),
    deleteOption: adminAnyProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        return await deleteVariationOption(input.id);
      }),
    updateOption: adminAnyProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().optional(),
        description: z.string().optional(),
        priceModifier: z.string().optional(),
        calculationType: z.enum(["unit", "m2", "linear", "package"]).optional(),
      }))
      .mutation(async ({ input }) => {
        const { id, ...data } = input;
        return await updateVariationOption(id, data);
      }),
    reorderTypes: adminAnyProcedure
      .input(z.object({
        updates: z.array(z.object({
          id: z.number(),
          order: z.number(),
        })),
      }))
      .mutation(async ({ input }) => {
        return await reorderVariationTypes(input.updates);
      }),
    reorderOptions: adminAnyProcedure
      .input(z.object({
        updates: z.array(z.object({
          id: z.number(),
          order: z.number(),
        })),
      }))
      .mutation(async ({ input }) => {
        return await reorderVariationOptions(input.updates);
      }),
    reorderProductGroups: adminAnyProcedure
      .input(z.object({
        productId: z.number().int().positive(),
        variationTypeIds: z.array(z.number().int().positive()).max(1000),
      }))
      .mutation(async ({ input }) => {
        return await reorderProductVariationGroups(input.productId, input.variationTypeIds);
      }),
    reorderProductOptions: adminAnyProcedure
      .input(z.object({
        productId: z.number().int().positive(),
        variationTypeId: z.number().int().positive(),
        optionIds: z.array(z.number().int().positive()).max(1000),
      }))
      .mutation(async ({ input }) => {
        return await reorderProductVariationOptions(input.productId, input.variationTypeId, input.optionIds);
      }),
    getProductOptionLinks: adminAnyProcedure
      .input(z.object({ productId: z.number() }))
      .query(async ({ input }) => {
        return await getProductVariationOptionIds(input.productId);
      }),
    getProductEditorData: adminAnyProcedure
      .input(z.object({ productId: z.number().int().positive() }))
      .query(async ({ input }) => {
        const [optionIds, configuration] = await Promise.all([
          getProductVariationOptionIds(input.productId),
          getProductVariationConfiguration(input.productId),
        ]);
        return { optionIds, configuration };
      }),
    removeProductOptionLink: adminAnyProcedure
      .input(z.object({
        productId: z.number().int().positive(),
        variationTypeId: z.number().int().positive(),
        optionId: z.number().int().positive(),
      }))
      .mutation(async ({ input }) => {
        return await removeProductVariationOptionLink(input.productId, input.variationTypeId, input.optionId);
      }),
    setProductOptionLink: adminAnyProcedure
      .input(z.object({
        productId: z.number().int().positive(),
        variationTypeId: z.number().int().positive(),
        optionId: z.number().int().positive(),
        checked: z.boolean(),
      }))
      .mutation(async ({ input }) => {
        return await setProductVariationOptionLink(input.productId, input.variationTypeId, input.optionId, input.checked);
      }),
    saveProductOptionLinks: adminAnyProcedure
      .input(z.object({
        productId: z.number(),
        optionIds: z.array(z.number().int().positive()).max(1000),
      }))
      .mutation(async ({ input }) => {
        return await replaceProductVariationOptionLinks(input.productId, input.optionIds);
      }),
    copyProductOptionLinks: adminAnyProcedure
      .input(z.object({
        sourceProductId: z.number().int().positive(),
        targetProductIds: z.array(z.number().int().positive()).min(1).max(500),
      }))
      .mutation(async ({ input }) => {
        return await copyProductVariationOptionLinks(input.sourceProductId, input.targetProductIds);
      }),
    linkGlobal: adminAnyProcedure
      .input(z.object({
        globalVariationId: z.number(),
        productId: z.number(),
      }))
      .mutation(async ({ input }) => {
        return await linkGlobalVariationToProduct(input.globalVariationId, input.productId);
      }),
    syncGlobalOptions: adminAnyProcedure
      .input(z.object({
        globalVariationId: z.number(),
      }))
      .mutation(async ({ input }) => {
        return await syncGlobalVariationOptions(input.globalVariationId);
      }),
    syncGlobalName: adminAnyProcedure
      .input(z.object({
        globalVariationId: z.number(),
        newName: z.string(),
      }))
      .mutation(async ({ input }) => {
        return await syncGlobalVariationName(input.globalVariationId, input.newName);
      }),
  }),

  // File Check - Procedimentos para checagem de arquivo
  fileCheck: router({
    create: protectedProcedure
      .input(z.object({
        orderItemId: z.number(),
        fileName: z.string(),
        fileSize: z.number().optional(),
      }))
      .mutation(async ({ input }) => {
        return await createFileCheck({
          orderItemId: input.orderItemId,
          fileName: input.fileName,
          fileSize: input.fileSize,
          status: "pendente",
        });
      }),
    getByOrderItem: publicProcedure
      .input(z.object({ orderItemId: z.number() }))
      .query(async ({ input }) => {
        return await getFileCheckByOrderItem(input.orderItemId);
      }),
    updateStatus: adminProcedure
      .input(z.object({
        fileCheckId: z.number(),
        status: z.enum(["pendente", "aprovado", "rejeitado"]),
        issues: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        return await updateFileCheckStatus(input.fileCheckId, input.status, input.issues);
      }),
  }),

  // Search - Busca global de produtos, categorias e materiais
  search: router({
    global: publicProcedure
      .input(z.object({ query: z.string() }))
      .query(async ({ input }) => {
        return await searchGlobal(input.query);
      }),
  }),
  // CRM - Gestão de Clientes
  crm: crmRouter,
  // Financial - Controle Financeiro
  financial: financialRouter,
  // Web2Print - Validação de Arquivos
  web2print: web2printRouter,
  // Automation - Automação Inteligente
  automation: automationRouter,
  // Attributes - Atributos Dinâmicos
  attributes: attributesRouter,
  // Product Segments - Múltiplos Segmentos por Produto
  productSegments: productSegmentsRouter,
  // Pricing - Precificação Dinâmica
  pricing: pricingRouter,
  // Pricing Rules - Regras de Precificação Reutilizáveis
  pricingRules: pricingRulesRouter,
  // Delivery Options - Prazos de Entrega
  deliveryOptions: router({
    getByProduct: publicProcedure
      .input(z.object({ productId: z.number() }))
      .query(async ({ input }) => {
        return await getDeliveryOptionsByProduct(input.productId);
      }),
    create: adminAnyProcedure
      .input(z.object({
        productId: z.number(),
        name: z.string(),
        daysToDeliver: z.number(),
        pricePerM2: z.number().default(0),
        isActive: z.boolean().default(true),
        order: z.number().default(0),
      }))
      .mutation(async ({ input }) => {
        return await createDeliveryOption(input);
      }),
    update: adminAnyProcedure
      .input(z.object({
        id: z.number(),
        name: z.string().optional(),
        daysToDeliver: z.number().optional(),
        pricePerM2: z.number().optional(),
        isActive: z.boolean().optional(),
        order: z.number().optional(),
      }))
      .mutation(async ({ input }) => {
        const { id, ...data } = input;
        return await updateDeliveryOption(id, data);
      }),
    delete: adminAnyProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ input }) => {
        return await deleteDeliveryOption(input.id);
      }),
    reorder: adminAnyProcedure
      .input(z.object({
        updates: z.array(z.object({ id: z.number(), order: z.number() }))
      }))
      .mutation(async ({ input }) => {
        return await reorderDeliveryOptions(input.updates);
      }),
    generateShippingLabel: adminProcedure
      .input(z.object({
        orderId: z.number(),
      }))
      .query(async ({ input }) => {
        throw new TRPCError({ code: 'NOT_IMPLEMENTED', message: 'Módulo de logística em reimplementação.' });
      }),
  }),
  cart: router({
    /**
     * Retorna os itens do carrinho.
     * Funciona para:
     *  - admin logado via Manus OAuth (ctx.user)
     *  - cliente logado via email/senha (cookie customer_session → customerId)
     *  - visitante anônimo (cookie cart_session)
     */
    getItems: publicProcedure.query(async ({ ctx }) => {
      const req = ctx.req as ExpressRequest;
      const userId = ctx.user?.id ?? null;
      const customerSessionToken = getCookieFromReq(req, "customer_session");
      let sessionId: string | null = null;
      const cartSeller = await getCheckoutSeller(req);
      if (cartSeller) return await getCartByUser(null, `seller_${cartSeller.id}`);

      // Tentar resolver customerId via customer_session
      if (!userId && customerSessionToken) {
        try {
          const { getDb: getDbInner } = await import("./db");
          const { customerSessions, customerAccounts } = await import("../drizzle/schema");
          const { eq, gt, and } = await import("drizzle-orm");
          const db = await getDbInner();
          if (db) {
            const now = Date.now();
            const [sess] = await db
              .select({ customerId: customerSessions.customerId })
              .from(customerSessions)
              .where(and(eq(customerSessions.token, customerSessionToken), gt(customerSessions.expiresAt, now)))
              .limit(1);
            if (sess) {
              return await getCartByUser(null, `cust_${sess.customerId}`);
            }
          }
        } catch (_) {}
      }

      // Visitante anônimo via cart_session cookie
      if (!userId) {
        sessionId = getCookieFromReq(req, "cart_session") ?? null;
        return await getCartByUser(null, sessionId);
      }

      return await getCartByUser(userId);
    }),

    getCount: publicProcedure.query(async ({ ctx }) => {
      const req = ctx.req as ExpressRequest;
      const userId = ctx.user?.id ?? null;
      const customerSessionToken = getCookieFromReq(req, "customer_session");
      const cartSeller = await getCheckoutSeller(req);
      if (cartSeller) return await getCartItemCount(null, `seller_${cartSeller.id}`);

      if (!userId && customerSessionToken) {
        try {
          const { getDb: getDbInner } = await import("./db");
          const { customerSessions } = await import("../drizzle/schema");
          const { eq, gt, and } = await import("drizzle-orm");
          const db = await getDbInner();
          if (db) {
            const now = Date.now();
            const [sess] = await db
              .select({ customerId: customerSessions.customerId })
              .from(customerSessions)
              .where(and(eq(customerSessions.token, customerSessionToken), gt(customerSessions.expiresAt, now)))
              .limit(1);
            if (sess) {
              return await getCartItemCount(null, `cust_${sess.customerId}`);
            }
          }
        } catch (_) {}
      }

      if (!userId) {
        const sessionId = getCookieFromReq(req, "cart_session") ?? null;
        return await getCartItemCount(null, sessionId);
      }

      return await getCartItemCount(userId);
    }),

    addItem: publicProcedure
      .input(z.object({
        productId: z.number(),
        quantity: z.number().min(1).default(1),
        shippingWeight: z.number().nonnegative().optional(),
        selectedAttributes: z.string().optional(),
        customDimensions: z.string().optional(),
        priceAtCart: z.number(),
        pixPriceAtCart: z.number().nonnegative().optional(),
        cardPriceAtCart: z.number().nonnegative().optional(),
        maxInstallments: z.number().int().min(1).max(12).optional().default(12),
        selectedPaymentMethod: z.enum(["pix", "cartao"]).optional().default("pix"),
        artFileUrl: z.string().optional(),
        artFileUrls: z.string().optional(),
        notes: z.string().optional(),
        shippingMethod: z.string().optional().default("retirada"),
        shippingPrice: z.number().optional().default(0),
        shippingLabel: z.string().optional(),
        variationSnapshot: z.string().optional(),
        prazoName: z.string().optional(),
        prazoHours: z.number().optional(),
        urgencyRate: z.number().nonnegative().optional(),
        urgencyMultiplier: z.number().nonnegative().optional(),
        urgencyUnit: z.string().optional(),
        urgencySurcharge: z.number().nonnegative().optional(),
        forecastDate: z.string().optional(),
        forecastLabel: z.string().optional(),
        cepDestino: z.string().optional(),
        freeShippingRules: z.string().optional(),
        globalFreeShippingEligible: z.boolean().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const req = ctx.req as ExpressRequest;
        const res = ctx.res as ExpressResponse;
        const userId = ctx.user?.id ?? null;
        const customerSessionToken = getCookieFromReq(req, "customer_session");
        const cartSeller = await getCheckoutSeller(req);
        let cartInput: any = input;
        if (!input.freeShippingRules || input.globalFreeShippingEligible === undefined) { const db = await getDb(); const [product] = db ? await db.select({ freeShippingRules: products.freeShippingRules, globalFreeShippingEligible: products.globalFreeShippingEligible }).from(products).where(eq(products.id, input.productId)).limit(1) : []; cartInput = { ...input, freeShippingRules: input.freeShippingRules ?? product?.freeShippingRules ?? "{}", globalFreeShippingEligible: input.globalFreeShippingEligible ?? product?.globalFreeShippingEligible ?? true }; }
        if (cartSeller) {
          const id = await addToCart({ sessionId: `seller_${cartSeller.id}`, ...cartInput });
          return { id };
        }

        // Resolver customerId via customer_session
        if (!userId && customerSessionToken) {
          try {
            const { getDb: getDbInner } = await import("./db");
            const { customerSessions } = await import("../drizzle/schema");
            const { eq, gt, and } = await import("drizzle-orm");
            const db = await getDbInner();
            if (db) {
              const now = Date.now();
              const [sess] = await db
                .select({ customerId: customerSessions.customerId })
                .from(customerSessions)
                .where(and(eq(customerSessions.token, customerSessionToken), gt(customerSessions.expiresAt, now)))
                .limit(1);
              if (sess) {
                const id = await addToCart({ sessionId: `cust_${sess.customerId}`, ...cartInput });
                return { id };
              }
            }
          } catch (_) {}
        }

        if (userId) {
          const id = await addToCart({ userId, ...cartInput });
          return { id };
        }

        // Visitante anônimo: gerar/usar cart_session cookie
        let sessionId = getCookieFromReq(req, "cart_session");
        if (!sessionId) {
          const { nanoid: nid } = await import("nanoid");
          sessionId = nid(32);
          res.cookie("cart_session", sessionId, {
            ...getSessionCookieOptions(req),
            maxAge: 60 * 60 * 24 * 30, // 30 dias
          });
        }
        const id = await addToCart({ sessionId, ...cartInput });
        return { id };
      }),

    updateItem: publicProcedure
      .input(z.object({
        id: z.number(), quantity: z.number().min(1), shippingWeight: z.number().nonnegative().optional(),
        selectedAttributes: z.string().nullable().optional(), customDimensions: z.string().nullable().optional(),
        priceAtCart: z.number(), pixPriceAtCart: z.number().nonnegative().optional(), cardPriceAtCart: z.number().nonnegative().optional(),
        maxInstallments: z.number().int().min(1).max(12).optional(),
        selectedPaymentMethod: z.enum(["pix", "cartao"]).optional(), artFileUrl: z.string().nullable().optional(), artFileUrls: z.string().nullable().optional(), notes: z.string().nullable().optional(),
        variationSnapshot: z.string().nullable().optional(), prazoName: z.string().nullable().optional(), prazoHours: z.number().optional(), urgencyRate: z.number().nonnegative().optional(), urgencyMultiplier: z.number().nonnegative().optional(), urgencyUnit: z.string().optional(), urgencySurcharge: z.number().nonnegative().optional(), forecastDate: z.string().nullable().optional(), forecastLabel: z.string().nullable().optional(), cepDestino: z.string().nullable().optional(), freeShippingRules: z.string().nullable().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const req = ctx.req as ExpressRequest;
        const userId = ctx.user?.id ?? null;
        let sessionId: string | null = null;
        const cartSeller = await getCheckoutSeller(req);
        if (cartSeller) sessionId = `seller_${cartSeller.id}`;
        if (!userId && !cartSeller) {
          const customerSessionToken = getCookieFromReq(req, "customer_session");
          if (customerSessionToken) {
            try {
              const db = await getDb();
              if (db) {
                const { customerSessions } = await import("../drizzle/schema");
                const { eq, gt, and } = await import("drizzle-orm");
                const [session] = await db.select({ customerId: customerSessions.customerId }).from(customerSessions).where(and(eq(customerSessions.token, customerSessionToken), gt(customerSessions.expiresAt, Date.now()))).limit(1);
                if (session) sessionId = `cust_${session.customerId}`;
              }
            } catch (_) {}
          }
          if (!sessionId) sessionId = getCookieFromReq(req, "cart_session") ?? null;
        }
        await updateCartItemDetails(input.id, userId, sessionId, input);
        return { success: true, id: input.id };
      }),

    updateQuantity: publicProcedure
      .input(z.object({ id: z.number(), quantity: z.number().min(1) }))
      .mutation(async ({ ctx, input }) => {
        const req = ctx.req as ExpressRequest;
        const userId = ctx.user?.id ?? null;
        // Resolver sessionId: customer_session tem PRIORIDADE sobre cart_session
        let sessionId: string | null = null;
        const cartSeller = await getCheckoutSeller(req);
        if (cartSeller) sessionId = `seller_${cartSeller.id}`;
        if (!userId && !cartSeller) {
          const customerSessionToken = getCookieFromReq(req, "customer_session");
          if (customerSessionToken) {
            try {
              const { getDb: getDbInner } = await import("./db");
              const { customerSessions } = await import("../drizzle/schema");
              const { eq, gt, and } = await import("drizzle-orm");
              const db = await getDbInner();
              if (db) {
                const now = Date.now();
                const [sess] = await db.select({ customerId: customerSessions.customerId }).from(customerSessions).where(and(eq(customerSessions.token, customerSessionToken), gt(customerSessions.expiresAt, now))).limit(1);
                if (sess) sessionId = `cust_${sess.customerId}`;
              }
            } catch (_) {}
          }
          // Fallback para cart_session se não há customer_session
          if (!sessionId) sessionId = getCookieFromReq(req, "cart_session") ?? null;
        }
        // Recalcular frete se o item tem CEP e método de entrega por transportadora
        let newShippingPrice: number | null = null;
        try {
          const db = await getDb();
          if (db) {
            const { sql: drizzleSql } = await import("drizzle-orm");
            // Buscar o item do carrinho para obter cepDestino, shippingMethod e dados do produto
            let cartRow: any = null;
            if (userId) {
              const rows = await db.execute(
                drizzleSql`SELECT ci.cepDestino, ci.shippingMethod, ci.shippingPrice, ci.shippingWeight, ci.variationSnapshot,
                  p.weight, p.height, p.width, p.length
                  FROM cartItems ci JOIN products p ON ci.productId = p.id
                  WHERE ci.id = ${input.id} AND ci.userId = ${userId} LIMIT 1`
              ) as any;
              cartRow = (rows[0] ?? [])[0] ?? null;
            } else if (sessionId) {
              const rows = await db.execute(
                drizzleSql`SELECT ci.cepDestino, ci.shippingMethod, ci.shippingPrice, ci.shippingWeight, ci.variationSnapshot,
                  p.weight, p.height, p.width, p.length
                  FROM cartItems ci JOIN products p ON ci.productId = p.id
                  WHERE ci.id = ${input.id} AND ci.sessionId = ${sessionId} LIMIT 1`
              ) as any;
              cartRow = (rows[0] ?? [])[0] ?? null;
            }
            if (cartRow && cartRow.cepDestino && cartRow.shippingMethod && cartRow.shippingMethod !== "retirada" && !String(cartRow.shippingMethod).startsWith("local_")) {
              // Recalcular frete via Melhor Envio
              const { calculateShipping: calcME } = await import("./melhorenvio-api");
              const { logisticsSettings, carriers } = await import("../drizzle/schema");
              const { eq: eqOp } = await import("drizzle-orm");
              const settingsRows = await db.select().from(logisticsSettings).limit(1);
              const settings = settingsRows[0] ?? null;
              if (settings?.accessToken && settings.originCep) {
                let baseWeight = parseFloat(cartRow.shippingWeight ?? cartRow.weight ?? '0') || 0.5;
                if (!cartRow.shippingWeight && cartRow.variationSnapshot) {
                  try {
                    const snapshot = JSON.parse(cartRow.variationSnapshot);
                    const tiragem = Array.isArray(snapshot)
                      ? snapshot.find((entry: any) => /tiragem/i.test(String(entry?.name ?? entry?.type ?? "")))
                      : null;
                    const selectedRun = String(tiragem?.value ?? tiragem?.option ?? "").replace(/\D/g, "");
                    const baseRun = String(tiragem?.baseValue ?? selectedRun).replace(/\D/g, "");
                    if (selectedRun && baseRun && Number(baseRun) > 0) baseWeight *= Number(selectedRun) / Number(baseRun);
                  } catch (_) {}
                }
                const baseH = parseFloat(cartRow.height ?? '0') || 5;
                const baseW = parseFloat(cartRow.width ?? '0') || 30;
                const baseL = parseFloat(cartRow.length ?? '0') || 40;
                const qty = input.quantity;
                const totalWeight = Math.max(0.1, baseWeight * qty);
                const stackFactor = Math.ceil(Math.sqrt(qty));
                const payload = {
                  from: { postal_code: settings.originCep },
                  to: { postal_code: cartRow.cepDestino },
                  package: {
                    height: Math.min(baseH * stackFactor, 100),
                    width: baseW,
                    length: baseL,
                    weight: Math.round(totalWeight * 1000) / 1000,
                  },
                  options: { insurance_value: 0, receipt: false, own_hand: false },
                };
                const activeCarriers = await db.select().from(carriers).where(eqOp(carriers.isActive, true));
                const activeCarrierMap = new Map(activeCarriers.map((c: any) => [c.companyId, true]));
                const targetMethod = String(cartRow.shippingMethod);
                const quotes = await calcME(settings.accessToken, settings.sandbox, {
                  ...payload,
                  services: targetMethod,
                });
                const matched = quotes.find((q: any) => !q.error && activeCarrierMap.has(q.company.id) && String(q.id) === targetMethod);
                if (matched) {
                  newShippingPrice = parseFloat((matched as any).custom_price || (matched as any).price);
                }
              }
            }
          }
        } catch (_) {
          // Silencioso: falha no recálculo não bloqueia a atualização de quantidade
        }
        await updateCartItemQuantity(input.id, userId, input.quantity, sessionId, newShippingPrice);
        return { success: true, shippingRecalculated: newShippingPrice !== null, shippingPrice: newShippingPrice };
      }),

    updateShipping: publicProcedure
      .input(z.object({ shippingMethod: z.string(), shippingPrice: z.number(), shippingLabel: z.string(), destinationCep: z.string().regex(/^\d{8}$/).optional() }))
      .mutation(async ({ ctx, input }) => {
        const req = ctx.req as ExpressRequest;
        const userId = ctx.user?.id ?? null;
        let sessionId: string | null = null;
        const cartSeller = await getCheckoutSeller(req);
        if (cartSeller) sessionId = `seller_${cartSeller.id}`;
        if (!userId && !cartSeller) {
          const customerSessionToken = getCookieFromReq(req, "customer_session");
          if (customerSessionToken) {
            const db = await getDb();
            if (db) {
              const { customerSessions } = await import("../drizzle/schema");
              const { eq, gt, and } = await import("drizzle-orm");
              const [session] = await db.select({ customerId: customerSessions.customerId })
                .from(customerSessions)
                .where(and(eq(customerSessions.token, customerSessionToken), gt(customerSessions.expiresAt, Date.now())))
                .limit(1);
              if (session) sessionId = `cust_${session.customerId}`;
            }
          }
        }
        if (!userId && !sessionId) sessionId = getCookieFromReq(req, "cart_session") ?? null;
        await updateCartShipping(userId, sessionId, input.shippingMethod, input.shippingPrice, input.shippingLabel, input.destinationCep);
        return { success: true };
      }),

    removeItem: publicProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const req = ctx.req as ExpressRequest;
        const userId = ctx.user?.id ?? null;
        // Resolver customer_session PRIMEIRO (tem prioridade sobre cart_session)
        let sessionId: string | null = null;
        const cartSeller = await getCheckoutSeller(req);
        if (cartSeller) sessionId = `seller_${cartSeller.id}`;
        if (!userId && !cartSeller) {
          const customerSessionToken = getCookieFromReq(req, "customer_session");
          if (customerSessionToken) {
            try {
              const { getDb: getDbInner } = await import("./db");
              const { customerSessions } = await import("../drizzle/schema");
              const { eq, gt, and } = await import("drizzle-orm");
              const db = await getDbInner();
              if (db) {
                const now = Date.now();
                const [sess] = await db.select({ customerId: customerSessions.customerId }).from(customerSessions).where(and(eq(customerSessions.token, customerSessionToken), gt(customerSessions.expiresAt, now))).limit(1);
                if (sess) sessionId = `cust_${sess.customerId}`;
              }
            } catch (_) {}
          }
          // Fallback para cart_session se não há customer_session
          if (!sessionId) sessionId = getCookieFromReq(req, "cart_session") ?? null;
        } else {
          sessionId = getCookieFromReq(req, "cart_session") ?? null;
        }
        await removeFromCart(input.id, userId, sessionId);
        return { success: true };
      }),

    clear: publicProcedure.mutation(async ({ ctx }) => {
      const req = ctx.req as ExpressRequest;
      const userId = ctx.user?.id ?? null;
      // Resolver customer_session PRIMEIRO
      let sessionId: string | null = null;
      const cartSeller = await getCheckoutSeller(req);
      if (cartSeller) sessionId = `seller_${cartSeller.id}`;
      if (!userId && !cartSeller) {
        const customerSessionToken = getCookieFromReq(req, "customer_session");
        if (customerSessionToken) {
          try {
            const { getDb: getDbInner } = await import("./db");
            const { customerSessions } = await import("../drizzle/schema");
            const { eq, gt, and } = await import("drizzle-orm");
            const db = await getDbInner();
            if (db) {
              const now = Date.now();
              const [sess] = await db.select({ customerId: customerSessions.customerId }).from(customerSessions).where(and(eq(customerSessions.token, customerSessionToken), gt(customerSessions.expiresAt, now))).limit(1);
              if (sess) sessionId = `cust_${sess.customerId}`;
            }
          } catch (_) {}
        }
        if (!sessionId) sessionId = getCookieFromReq(req, "cart_session") ?? null;
      }
      await clearCart(userId, sessionId);
      return { success: true };
    }),
  }),

  // ============================================================
  // CHECKOUT ROUTER
  // ============================================================
  checkout: router({
    createOrder: publicProcedure
      .input(z.object({
        deliveryFullName: z.string().min(3),
        deliveryPhone: z.string().min(8),
        deliveryStreet: z.string().optional().default(""),
        deliveryNumber: z.string().optional().default(""),
        deliveryComplement: z.string().optional(),
        deliveryReference: z.string().optional(),
        deliveryNeighborhood: z.string().optional().default(""),
        deliveryCity: z.string().optional().default(""),
        deliveryState: z.string().optional().default(""),
        deliveryZipCode: z.string().optional().default(""),
        deliveryLatitude: z.number().min(-90).max(90).optional(),
        deliveryLongitude: z.number().min(-180).max(180).optional(),
        freteId: z.string().optional(), // "retirada" = retirada na loja
        selectedShippingMethod: z.string().optional(),
        selectedShippingPrice: z.number().nonnegative().optional(),
        selectedShippingLabel: z.string().optional(),
        notes: z.string().optional(),
        // Compra como convidado
        guestEmail: z.string().email().optional(),
        guestName: z.string().optional(),
        associatedClientId: z.number().int().positive().optional(),
        // Criação opcional de conta
        createAccount: z.boolean().optional(),
        accountPassword: z.string().min(6).optional(),
        // Método de pagamento
        paymentMethod: z.string().optional(),
        termsVersion: z.string().min(1, "É necessário aceitar os termos e condições"),
      }))
      .mutation(async ({ ctx, input }) => {
        const req = ctx.req as ExpressRequest;
        const res = ctx.res as ExpressResponse;
        const userId = ctx.user?.id ?? null;
        const checkoutSeller = await getCheckoutSeller(req);
        const adminSession = checkoutSeller ? null : await authenticateAdminRequest(req);
        const checkoutAdmin = adminSession && (adminSession.role === "superadmin" || adminSession.role === "admin")
          ? adminSession
          : null;
        if (checkoutSeller && input.paymentMethod === "pagar_na_retirada" && !checkoutSeller.allowStorePickupPayment) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Pagamento na retirada não está liberado para este vendedor." });
        }
        const customerSessionToken = getCookieFromReq(req, "customer_session");
        const cartSessionId = getCookieFromReq(req, "cart_session") ?? null;

        // Resolver customerId via customer_session. A sessão comercial sempre usa carrinho próprio.
        let resolvedCustomerId: number | null = null;
        let resolvedLegacyClientId: number | null = null;
        if (checkoutSeller && input.associatedClientId) {
          const db = await getDb();
          const [associatedCustomer] = db
            ? await db.select({ id: clients.id }).from(clients).where(eq(clients.id, input.associatedClientId)).limit(1)
            : [];
          if (!associatedCustomer) {
            throw new TRPCError({ code: "NOT_FOUND", message: "Cliente associado não encontrado no CRM." });
          }
          resolvedLegacyClientId = associatedCustomer.id;
        }
        if (!checkoutSeller && !userId && customerSessionToken) {
          try {
            const { getDb: getDbInner } = await import("./db");
            const { customerSessions } = await import("../drizzle/schema");
            const { eq, gt, and } = await import("drizzle-orm");
            const db = await getDbInner();
            if (db) {
              const now = Date.now();
              const [sess] = await db
                .select({ customerId: customerSessions.customerId })
                .from(customerSessions)
                .where(and(eq(customerSessions.token, customerSessionToken), gt(customerSessions.expiresAt, now)))
                .limit(1);
              if (sess) resolvedCustomerId = sess.customerId;
            }
          } catch (_) {}
        }

        // 1. Buscar itens do carrinho
        let cartItems: any[];
        if (checkoutSeller) {
          cartItems = await getCartByUser(null, `seller_${checkoutSeller.id}`);
        } else if (userId) {
          cartItems = await getCartByUser(userId);
        } else if (resolvedCustomerId) {
          cartItems = await getCartByUser(null, `cust_${resolvedCustomerId}`);
        } else {
          cartItems = await getCartByUser(null, cartSessionId);
        }

        if (!cartItems || cartItems.length === 0) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Carrinho vazio" });
        }

        // 2. Calcular total com o snapshot correspondente à forma de pagamento escolhida.
        const isCardPayment = input.paymentMethod === "cartao_credito";
        const cardFeePercentage = isCardPayment ? await getGlobalCardFeePercentage() : 0;
        const subtotal = cartItems.reduce((sum: number, item: any) => {
          const pixOrResellerBase = parseFloat(item.pixPriceAtCart ?? item.priceAtCart) || 0;
          const selectedPrice = isCardPayment
            ? calculateCardPriceFromBase(pixOrResellerBase, cardFeePercentage)
            : pixOrResellerBase;
          return sum + (selectedPrice * item.quantity);
        }, 0);
        const requestedShippingPrice = input.selectedShippingPrice !== undefined
          ? input.selectedShippingPrice
          : cartItems[0]?.shippingPrice ? parseFloat(cartItems[0].shippingPrice) : 0;
        const selectedShippingMethod = input.selectedShippingMethod ?? cartItems[0]?.shippingMethod ?? null;
        const isPickupShipping = /retirada|pickup/i.test(`${selectedShippingMethod ?? ""} ${input.freteId ?? ""} ${input.selectedShippingLabel ?? ""}`);
        // O navegador nunca pode transformar sozinho uma modalidade paga em grátis.
        // Revalida a regra por UF usando o snapshot de cada produto; a rota oficial
        // de cotação continua sendo a responsável por distância local e preço.
        const persistedFreeShipping = cartItems.some((item: any) => Number(item.shippingPrice ?? 0) === 0 && /gr[aá]tis|free/i.test(String(item.shippingLabel ?? "")));
        const totalShippingWeight = cartItems.reduce((sum: number, item: any) => sum + (Number(item.shippingWeight ?? 0) * Number(item.quantity ?? 1)), 0);
        const destinationState = String(input.deliveryState ?? "").trim().toUpperCase();
        const carrierFreeShippingValid = !isPickupShipping && cartItems.length > 0 && cartItems.every((item: any) => {
          const rules = normalizeFreeShippingRules(item.freeShippingRules);
          return !!findCarrierFreeShippingRule(rules, destinationState, subtotal, totalShippingWeight);
        });
        if (requestedShippingPrice === 0 && !isPickupShipping && !persistedFreeShipping && !carrierFreeShippingValid) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "O frete grátis precisa ser recalculado e validado antes de finalizar o pedido." });
        }
        const shippingPrice = requestedShippingPrice;
        const selectedShippingLabel = input.selectedShippingLabel ?? cartItems[0]?.shippingLabel ?? null;
        const totalPrice = subtotal + shippingPrice;

        // 3. O número público é reservado por createOrderFromCart, com lock
        // transacional no contador de O.S.; o ID técnico continua autoincremental.

        // 3b. Vendedor pode usar um cliente já cadastrado; visitantes continuam protegidos contra conflito de conta.
        let finalCustomerId = resolvedCustomerId;
        if (!userId && !resolvedCustomerId && input.guestEmail) {
          try {
            const { customerAccounts: caCheck } = await import("../drizzle/schema");
            const { eq: eqCheck } = await import("drizzle-orm");
            const dbCheck = await (await import("./db")).getDb();
            if (dbCheck) {
              const [existingCheck] = await dbCheck.select({ id: caCheck.id }).from(caCheck).where(eqCheck(caCheck.email, input.guestEmail)).limit(1);
              if (existingCheck) {
                if (checkoutSeller) {
                  finalCustomerId = existingCheck.id;
                } else {
                  throw new TRPCError({
                    code: "CONFLICT",
                    message: "Este e-mail já possui uma conta cadastrada. Por favor, faça login para continuar.",
                  });
                }
              }
            }
          } catch (e: any) {
            if (e instanceof TRPCError) throw e;
          }
        }

        // 3c. Criar conta opcional (se cliente não logado e forneceu senha)
        if (!checkoutSeller && !userId && !resolvedCustomerId && input.accountPassword && input.guestEmail) {
          try {
            const { customerAccounts, customerSessions } = await import("../drizzle/schema");
            const { eq: eqInner } = await import("drizzle-orm");
            const bcryptInner = await import("bcryptjs");
            const { nanoid: nanoidInner } = await import("nanoid");
            const db = await (await import("./db")).getDb();
            if (db) {
              // Verificar se email já existe
              const [existing] = await db.select({ id: customerAccounts.id }).from(customerAccounts).where(eqInner(customerAccounts.email, input.guestEmail)).limit(1);
              if (!existing) {
                const nameParts = (input.guestName ?? input.deliveryFullName).trim().split(" ");
                const firstName = nameParts[0] ?? "Cliente";
                const lastName = nameParts.slice(1).join(" ") || "";
                const passwordHash = await bcryptInner.default.hash(input.accountPassword, 10);
                const emailVerificationToken = nanoidInner(32);
                const now = Date.now();
                const [inserted] = await db.insert(customerAccounts).values({
                  email: input.guestEmail,
                  passwordHash,
                  firstName,
                  lastName,
                  phone: input.deliveryPhone,
                  addressZipCode: input.deliveryZipCode,
                  addressStreet: input.deliveryStreet,
                  addressNumber: input.deliveryNumber,
                  addressComplement: input.deliveryComplement ?? null,
                  addressNeighborhood: input.deliveryNeighborhood,
                  addressCity: input.deliveryCity,
                  addressState: input.deliveryState,
                  status: "active" as const,
                  emailVerified: false,
                  emailVerificationToken,
                  createdAt: now,
                  updatedAt: now,
                });
                if (inserted?.insertId) {
                  finalCustomerId = Number(inserted.insertId);
                  // Criar sessão automática
                  const sessionToken = nanoidInner(48);
                  const expiresAt = now + 30 * 24 * 60 * 60 * 1000;
                  await db.insert(customerSessions).values({ token: sessionToken, customerId: finalCustomerId, expiresAt, createdAt: now });
                  // Definir cookie de sessão
                  const { getSessionCookieOptions } = await import("./_core/cookies");
                  res.cookie("customer_session", sessionToken, getSessionCookieOptions(req));
                  // Enviar e-mail de boas-vindas
                  try {
                    const { sendWelcomeEmail } = await import("./emailService");
                    await sendWelcomeEmail(input.guestEmail, firstName, emailVerificationToken);
                  } catch (_) {}
                }
              }
              // E-mail já verificado acima, não deve chegar aqui
            }
          } catch (e) {
            console.error("[CHECKOUT] Erro ao criar conta opcional:", e);
          }
        }

        // 4. Gerar guestToken para convidados (sem conta)
        const isGuest = !userId && !finalCustomerId;
        let guestToken: string | null = null;
        if (isGuest) {
          const { nanoid: nanoidGuest } = await import("nanoid");
          guestToken = nanoidGuest(48);
        }

        // 5. Montar payload
        const orderPayload = {
          userId: userId ?? 0, // 0 = pedido de visitante
          clientId: resolvedLegacyClientId ?? userId ?? 0,
          customerId: finalCustomerId ?? null,
          sellerId: checkoutSeller?.id ?? null,
          sellerName: checkoutSeller?.name ?? null,
          salesOwnerType: (checkoutSeller ? "seller" : checkoutAdmin ? "admin" : null) as "seller" | "admin" | null,
          salesOwnerName: checkoutSeller?.name ?? checkoutAdmin?.name ?? null,
          totalPrice,
          notes: input.notes,
          deliveryStreet: input.deliveryStreet,
          deliveryNumber: input.deliveryNumber,
          deliveryComplement: input.deliveryComplement,
          deliveryReference: input.deliveryReference,
          deliveryNeighborhood: input.deliveryNeighborhood,
          deliveryCity: input.deliveryCity,
          deliveryState: input.deliveryState,
          deliveryZipCode: input.deliveryZipCode,
          deliveryLatitude: input.deliveryLatitude ?? null,
          deliveryLongitude: input.deliveryLongitude ?? null,
          deliveryFullName: input.deliveryFullName,
          deliveryPhone: input.deliveryPhone,
          guestToken,
          guestEmail: isGuest ? (input.guestEmail ?? null) : null,
          guestName: isGuest ? (input.guestName ?? input.deliveryFullName) : null,
          shippingMethod: selectedShippingMethod,
          shippingPrice: shippingPrice,
          shippingLabel: selectedShippingLabel,
          paymentMethod: input.paymentMethod ?? null,
          termsAcceptedAt: new Date(),
          termsVersion: input.termsVersion,
          termsDocuments: JSON.stringify({ "Termos e Condições de Venda": input.termsVersion }),
          // Status inicial baseado no método de pagamento:
          // - PIX / cartão = aguardando_pagamento até confirmação real do provedor
          // - retirada = pagamento_retirada (pagar na retirada)
          // - outros = analisando
          initialStatus: input.paymentMethod === "pagar_na_retirada"
            ? "pagamento_retirada"
            : (input.paymentMethod === "pix" || input.paymentMethod === "cartao_credito")
              ? "aguardando_pagamento"
              : "analisando",
          cartItems: cartItems.map((item: any) => ({
            productId: item.productId,
            productName: item.productName ?? "Produto",
            quantity: item.quantity,
            priceAtCart: (() => {
              const base = parseFloat(item.pixPriceAtCart ?? item.priceAtCart) || 0;
              return isCardPayment ? calculateCardPriceFromBase(base, cardFeePercentage) : base;
            })(),
            selectedAttributes: item.selectedAttributes ?? undefined,
            variationSnapshot: item.variationSnapshot ?? undefined,
            customDimensions: item.customDimensions ?? undefined,
            artFileUrl: item.artFileUrl ?? undefined,
            notes: item.notes ?? undefined,
            prazoName: item.prazoName ?? undefined,
            prazoHours: item.prazoHours ?? undefined,
            urgencyRate: item.urgencyRate ? parseFloat(item.urgencyRate) : undefined,
            urgencyMultiplier: item.urgencyMultiplier ? parseFloat(item.urgencyMultiplier) : undefined,
            urgencyUnit: item.urgencyUnit ?? undefined,
            urgencySurcharge: item.urgencySurcharge ? parseFloat(item.urgencySurcharge) : undefined,
            forecastDate: item.forecastDate ?? undefined,
            forecastLabel: item.forecastLabel ?? undefined,
            shippingMethod: selectedShippingMethod ?? item.shippingMethod ?? undefined,
            shippingPrice: input.selectedShippingPrice !== undefined ? shippingPrice : (item.shippingPrice ? parseFloat(item.shippingPrice) : undefined),
            shippingLabel: selectedShippingLabel ?? item.shippingLabel ?? undefined,
            cepDestino: item.cepDestino ?? undefined,
          })),
        };

        // 6. Criar pedido
        const orderId = await createOrderFromCart(orderPayload);
        const createdOrder = await getOrderById(orderId);
        const orderNumber = String(createdOrder?.orderNumber ?? "");
        if (checkoutSeller) {
          const commissionDb = await getDb();
          if (!commissionDb) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Não foi possível registrar a comissão da venda." });
          await ensureSellerCommissionForOrder(commissionDb, orderId, { source: "seller_order" });
        }

        // 7. Carrinhos Pix/cartão permanecem até o recebimento real. Assim, pagamentos não concluídos
        // entram na fila normal de carrinhos abandonados em vez de gerar um pedido operacional.
        const retainCartUntilOnlinePayment = input.paymentMethod === "pix" || input.paymentMethod === "cartao_credito";
        if (!retainCartUntilOnlinePayment) {
          if (checkoutSeller) {
            await clearCart(null, `seller_${checkoutSeller.id}`);
          } else if (userId) {
            await clearCart(userId);
          } else if (finalCustomerId) {
            await clearCart(null, `cust_${finalCustomerId}`);
          } else if (cartSessionId) {
            await clearCart(null, cartSessionId);
            res.clearCookie("cart_session");
          }
        }

        // 8. Enviar e-mail de confirmação
        // Buscar e-mail do cliente em todos os cenários:
        // a) convidado sem conta → input.guestEmail
        // b) cliente com conta própria (customerAccount) → buscar no banco
        // c) cliente Manus OAuth (userId) → buscar no banco de users
        let emailTo: string | null = input.guestEmail ?? null;
        let emailFirstName = (input.guestName ?? input.deliveryFullName).split(" ")[0] ?? "Cliente";

        if (!emailTo && finalCustomerId) {
          try {
            const { customerAccounts: caTable } = await import("../drizzle/schema");
            const { eq: eqEmail } = await import("drizzle-orm");
            const dbEmail = await (await import("./db")).getDb();
            if (dbEmail) {
              const [ca] = await dbEmail
                .select({ email: caTable.email, firstName: caTable.firstName })
                .from(caTable)
                .where(eqEmail(caTable.id, finalCustomerId))
                .limit(1);
              if (ca?.email) {
                emailTo = ca.email;
                emailFirstName = ca.firstName || emailFirstName;
              }
            }
          } catch (_) {}
        }

        if (!emailTo && userId) {
          try {
            const { users } = await import("../drizzle/schema");
            const { eq: eqEmail } = await import("drizzle-orm");
            const dbEmail = await (await import("./db")).getDb();
            if (dbEmail) {
              const [u] = await dbEmail
                .select({ email: users.email, name: users.name })
                .from(users)
                .where(eqEmail(users.id, userId))
                .limit(1);
              if (u?.email) {
                emailTo = u.email;
                emailFirstName = (u.name || emailFirstName).split(" ")[0];
              }
            }
          } catch (_) {}
        }

        if (emailTo) {
          try {
            const { sendOrderConfirmationWithLink } = await import("./emailService");
            const trackUrl = guestToken
              ? `${process.env.VITE_SITE_URL || "https://graficaapp-uwgro8uv.manus.space"}/pedido/acompanhar/${guestToken}`
              : `${process.env.VITE_SITE_URL || "https://graficaapp-uwgro8uv.manus.space"}/pedido/${orderId}`;
            const result = await sendOrderConfirmationWithLink(emailTo, emailFirstName, orderNumber, totalPrice.toFixed(2), trackUrl);
            console.log(`[CHECKOUT] E-mail de confirmação enviado para ${emailTo}:`, result);
          } catch (e) {
            console.error("[CHECKOUT] Erro ao enviar e-mail de confirmação:", e);
          }
        } else {
          console.warn("[CHECKOUT] Nenhum e-mail encontrado para envio de confirmação. OrderNumber:", orderNumber);
        }

        // 9. Log de diagnóstico
        console.log("[CHECKOUT] Pedido criado:", {
          orderNumber,
          subtotal,
          shippingPrice,
          totalPrice,
          shippingMethod: cartItems[0]?.shippingMethod,
          shippingLabel: cartItems[0]?.shippingLabel,
        });

        return { orderId, orderNumber, guestToken, totalPrice };
      }),

    getOrderByNumber: publicProcedure
      .input(z.object({ orderNumber: z.string() }))
      .query(async ({ input }) => {
        const { getDb } = await import("./db");
        const dbInstance = await getDb();
        if (!dbInstance) return null;
        const { orders, orderItems } = await import("../drizzle/schema");
        const { eq, sql: drizzleSql } = await import("drizzle-orm");
        // Fetch order
        const orderRows = await dbInstance.select().from(orders).where(eq(orders.orderNumber, input.orderNumber)).limit(1);
        let order = orderRows[0] ?? null;
        // Fallback: se não encontrou pelo orderNumber, tenta pelo ID numérico
        if (!order && /^\d+$/.test(input.orderNumber)) {
          const { eq: eqId } = await import("drizzle-orm");
          const byIdRows = await dbInstance.select().from(orders).where(eqId(orders.id, parseInt(input.orderNumber))).limit(1);
          order = byIdRows[0] ?? null;
        }
        if (!order) return null;
        // Fetch items with product image, individual expedition status and protocol
        const itemRows = await dbInstance.execute(
          drizzleSql`SELECT oi.*, p.imageUrl as productImage, p.showArtworkUpload, p.artworkUploadMode, e.status as expeditionStatus, e.delivery_protocol as deliveryProtocol FROM orderItems oi LEFT JOIN products p ON oi.productId = p.id LEFT JOIN orderItemExpeditions e ON e.orderItemId = oi.id WHERE oi.orderId = ${order.id}`
        ) as any;
        const items = (itemRows[0] ?? []) as any[];
        return { order: { ...order, status: deriveCustomerOrderStatus(order.status, items) }, items };
      }),
    getOrderByToken: publicProcedure
      .input(z.object({ token: z.string() }))
      .query(async ({ input }) => {
        const { getDb } = await import("./db");
        const dbInstance = await getDb();
        if (!dbInstance) return null;
        const { orders, orderItems, orderStatusHistory } = await import("../drizzle/schema");
        const { eq, sql: drizzleSql } = await import("drizzle-orm");
        const orderRows = await dbInstance.select().from(orders).where(eq(orders.guestToken, input.token)).limit(1);
        const order = orderRows[0] ?? null;
        if (!order) return null;
        const itemRows = await dbInstance.execute(
          drizzleSql`SELECT oi.*, p.imageUrl as productImage, p.showArtworkUpload, p.artworkUploadMode, e.status as expeditionStatus, e.delivery_protocol as deliveryProtocol FROM orderItems oi LEFT JOIN products p ON oi.productId = p.id LEFT JOIN orderItemExpeditions e ON e.orderItemId = oi.id WHERE oi.orderId = ${order.id}`
        ) as any;
        const items = (itemRows[0] ?? []) as any[];
        const history = await dbInstance.select().from(orderStatusHistory).where(eq(orderStatusHistory.orderId, order.id));
        return { order: { ...order, status: deriveCustomerOrderStatus(order.status, items) }, items, history };
      }),

    getMyOrders: protectedProcedure.query(async ({ ctx }) => {
      return await getOrdersByUser(ctx.user.id);
    }),

        getOrderById: adminAnyProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ input, ctx }) => {
        requireOrderOperationalAccess(ctx);
        // Suporta admin_session e Manus OAuth — admin pode ver qualquer pedido
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const order = await getOrderById(input.id);
        if (!order) throw new TRPCError({ code: "NOT_FOUND", message: "Pedido não encontrado" });
        const { sql: sqlOp } = await import("drizzle-orm");
        const itemRows = await db.execute(
          sqlOp`SELECT oi.*, p.imageUrl as productImage,
            e.status as expeditionStatus,
            e.etiqueta_impressa as etiquetaImpressa,
            e.labelPrintCount as labelPrintCount,
            e.labelLastPrintedAt as labelLastPrintedAt,
            e.delivery_protocol as deliveryProtocol
            FROM orderItems oi
            LEFT JOIN products p ON oi.productId = p.id
            LEFT JOIN orderItemExpeditions e ON e.orderItemId = oi.id
            WHERE oi.orderId = ${input.id}`
        ) as any;
        const items = (itemRows[0] ?? []) as any[];
        const itemIds = items.map((item) => Number(item.id)).filter((id) => Number.isFinite(id) && id > 0);
        const approvedPreviewRows = itemIds.length > 0
          ? await db.select({ orderItemId: orderArtPreviews.orderItemId, imageUrl: orderArtPreviews.imageUrl })
            .from(orderArtPreviews)
            .where(and(
              inArray(orderArtPreviews.orderItemId, itemIds),
              inArray(orderArtPreviews.status, ["arte_final_aprovada", "arte_final_aprovada_pelo_cliente", "aprovada", "approved"]),
            ))
            .orderBy(desc(orderArtPreviews.createdAt))
          : [];
        const approvedPreviewByItem = new Map<number, string>();
        for (const preview of approvedPreviewRows) {
          if (preview.orderItemId != null && preview.imageUrl && !approvedPreviewByItem.has(preview.orderItemId)) {
            approvedPreviewByItem.set(preview.orderItemId, preview.imageUrl);
          }
        }
        const itemsWithApprovedPreview = items.map((item) => ({
          ...item,
          approvedArtPreviewUrl: approvedPreviewByItem.get(Number(item.id)) ?? item.approvedArtPreviewUrl ?? item.artFileUrl ?? null,
        }));
        // Buscar dados completos do cliente (customerAccount + endereço padrão)
        let customerData: any = null;
        const orderAny = order as any;
        if (orderAny.customerId) {
          const customerRows = await db.execute(
            sqlOp`SELECT
              ca.id, ca.firstName, ca.lastName, ca.email, ca.phone, ca.cpfCnpj,
              COALESCE(addr.fullName, CONCAT(ca.firstName, ' ', ca.lastName)) as addrFullName,
              COALESCE(addr.phone, ca.phone) as addrPhone,
              COALESCE(addr.street, ca.addressStreet) as street,
              COALESCE(addr.number, ca.addressNumber) as number,
              COALESCE(addr.complement, ca.addressComplement) as complement,
              COALESCE(addr.neighborhood, ca.addressNeighborhood) as neighborhood,
              COALESCE(addr.city, ca.addressCity) as city,
              COALESCE(addr.state, ca.addressState) as state,
              COALESCE(addr.zipCode, ca.addressZipCode) as zipCode
            FROM customer_accounts ca
            LEFT JOIN customerAddresses addr ON addr.userId = ca.id AND addr.isDefault = 1
            WHERE ca.id = ${orderAny.customerId}
            LIMIT 1`
          ) as any;
          customerData = (customerRows[0] ?? [])[0] ?? null;
        }
        return { ...order, items: itemsWithApprovedPreview, customerData };
      }),
    getOrderHistory: adminAnyProcedure
      .input(z.object({ orderId: z.number() }))
      .query(async ({ input, ctx }) => {
        requireOrderOperationalAccess(ctx);
        // Suporta admin_session e Manus OAuth — admin pode ver histórico de qualquer pedido
        return await getOrderStatusHistory(input.orderId);
      }),
    reorder: protectedProcedure
      .input(z.object({ orderId: z.number() }))
      .mutation(async ({ ctx, input }) => {
        // Buscar pedido original
        const order = await getOrderDetailByUser(input.orderId, ctx.user.id);
        if (!order) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Pedido não encontrado" });
        }
        // Adicionar cada item do pedido ao carrinho — clonar 100% dos campos
        let addedCount = 0;
        for (const item of (order as any).items ?? []) {
          await addToCart({
            userId: ctx.user.id,
            productId: item.productId,
            quantity: item.quantity,
            priceAtCart: parseFloat(item.priceAtOrder ?? item.priceAtCart ?? "0"),
            selectedAttributes: item.selectedAttributes ?? undefined,
            customDimensions: item.customDimensions ?? undefined,
            artFileUrl: item.artFileUrl ?? undefined,
            notes: item.notes ?? undefined,
            shippingMethod: item.shippingMethod ?? undefined,
            shippingPrice: item.shippingPrice ? parseFloat(item.shippingPrice) : undefined,
            shippingLabel: item.shippingLabel ?? undefined,
            variationSnapshot: item.variationSnapshot ?? undefined,
            prazoName: item.prazoName ?? undefined,
            prazoHours: item.prazoHours ?? undefined,
            urgencyRate: item.urgencyRate ? parseFloat(item.urgencyRate) : undefined,
            urgencyMultiplier: item.urgencyMultiplier ? parseFloat(item.urgencyMultiplier) : undefined,
            urgencyUnit: item.urgencyUnit ?? undefined,
            urgencySurcharge: item.urgencySurcharge ? parseFloat(item.urgencySurcharge) : undefined,
            forecastDate: item.forecastDate ?? undefined,
            forecastLabel: item.forecastLabel ?? undefined,
            cepDestino: item.cepDestino ?? undefined,
          });
          addedCount++;
        }
        return { addedCount };
      }),
    getActiveSellers: adminAnyProcedure.query(async ({ ctx }) => {
      requireOrderOperationalAccess(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });
      return db.select({ id: sellers.id, name: adminAccounts.name })
        .from(sellers)
        .innerJoin(adminAccounts, eq(sellers.adminAccountId, adminAccounts.id))
        .where(and(eq(sellers.status, "active"), eq(adminAccounts.status, "active")))
        .orderBy(asc(adminAccounts.name));
    }),
    getAllOrders: adminAnyProcedure
      .input(z.object({ sellerId: z.number().int().positive().optional(), directSite: z.boolean().optional(), workflow: z.enum(["prepress", "production"]).optional() }).optional())
      .query(async ({ ctx, input }) => {
      requireOrderOperationalAccess(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database not available" });
      const { orders: ordersTable, deletedOrders: deletedOrdersTable, deletedOrderAudits: deletedOrderAuditsTable, orderArtPreviews } = await import("../drizzle/schema.js");
      const { desc, sql } = await import("drizzle-orm");
      const deletedRows = await db.select({ orderId: deletedOrdersTable.orderId }).from(deletedOrdersTable);
      const deletedAuditRows = await db.select({ orderId: deletedOrderAuditsTable.orderId })
        .from(deletedOrderAuditsTable)
        .where(isNull(deletedOrderAuditsTable.restoredAt));
      const conditions = [] as any[];
      if (input?.directSite) conditions.push(and(isNull(ordersTable.sellerId), isNull(ordersTable.sellerName)));
      if (input?.sellerId) conditions.push(eq(ordersTable.sellerId, input.sellerId));
      if (input?.workflow === "prepress") {
        conditions.push(and(
          sql`${ordersTable.status} NOT IN ('pronto_entrega', 'pronto_retirada', 'saiu_entrega', 'em_transporte', 'entregue', 'cancelado')`,
          or(
            sql`${ordersTable.status} IN ('pagamento_aprovado', 'pagamento_retirada', 'analisando', 'com_problemas')`,
            sql`EXISTS (
              SELECT 1 FROM orderItems workflow_items
              WHERE workflow_items.orderId = ${ordersTable.id}
                AND (workflow_items.preProductionStatus IN ('aguardando_liberacao_comercial', 'liberado_analise', 'nova_arte_reenviada', 'ajustar_arte', 'com_problemas', 'arte_final_aprovada', 'em_producao', 'refazendo_material') OR workflow_items.correctionAction = 'rework')
            )`,
          ),
        ));
      } else if (input?.workflow === "production") {
        conditions.push(or(
          sql`EXISTS (
            SELECT 1 FROM orderItems production_items
            WHERE production_items.orderId = ${ordersTable.id}
              AND production_items.preProductionStatus IN ('em_producao', 'impresso', 'acabamento_finalizado')
          )`,
        ));
      }
      const hiddenOrderIds = Array.from(new Set([
        ...deletedRows.map((row) => row.orderId),
        ...deletedAuditRows.map((row) => row.orderId),
      ]));
      if (hiddenOrderIds.length) conditions.push(sql`${ordersTable.id} NOT IN (${sql.join(hiddenOrderIds.map((orderId) => sql`${orderId}`), sql`, `)})`);
      const orderRows = await db.select().from(ordersTable)
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(desc(ordersTable.createdAt));
      if (!orderRows.length) return [];
      const customerIds = Array.from(new Set(orderRows.map((order) => order.customerId).filter((id): id is number => Boolean(id))));
      const customerLoginRows = customerIds.length
        ? await db.select({ id: customerAccounts.id, lastLogin: customerAccounts.lastLogin }).from(customerAccounts).where(inArray(customerAccounts.id, customerIds))
        : [];
      const lastLoginByCustomerId = new Map(customerLoginRows.map((customer) => [customer.id, customer.lastLogin]));
      const itemRows = await db.select({
        orderId: orderItems.orderId,
        id: orderItems.id,
        productName: orderItems.productName,
        preProductionStatus: orderItems.preProductionStatus,
        correctionAction: orderItems.correctionAction,
        reprintRequired: orderItems.reprintRequired,
        artFileUrl: orderItems.artFileUrl,
      }).from(orderItems)
        .where(inArray(orderItems.orderId, orderRows.map((order) => order.id)));
      const previewRows = await db.select({
        orderId: orderArtPreviews.orderId,
        orderItemId: orderArtPreviews.orderItemId,
        imageUrl: orderArtPreviews.imageUrl,
        status: orderArtPreviews.status,
        createdAt: orderArtPreviews.createdAt,
      }).from(orderArtPreviews)
        .where(and(
          inArray(orderArtPreviews.orderId, orderRows.map((order) => order.id)),
          inArray(orderArtPreviews.status, ["arte_final_aprovada", "arte_final_aprovada_pelo_cliente", "aprovada", "approved"]),
        ))
        .orderBy(desc(orderArtPreviews.createdAt));
        const previewsByItem = new Map<number, typeof previewRows[number]>();
        const approvedPreviewStatuses = new Set(["arte_final_aprovada", "arte_final_aprovada_pelo_cliente", "aprovada", "approved"]);
        for (const preview of previewRows) {
          const previewItemId = Number(preview.orderItemId);
          if (!Number.isFinite(previewItemId) || previewItemId <= 0) continue;
          const previous = previewsByItem.get(previewItemId);
          const isApproved = approvedPreviewStatuses.has(preview.status);
          const previousIsApproved = previous ? approvedPreviewStatuses.has(previous.status) : false;
        if (!previous || (isApproved && !previousIsApproved) || (isApproved === previousIsApproved && new Date(preview.createdAt).getTime() > new Date(previous.createdAt).getTime())) {
          previewsByItem.set(previewItemId, preview);
        }
      }
      const itemsByOrder = new Map<number, any[]>();
      for (const item of itemRows) {
        const items = itemsByOrder.get(item.orderId) ?? [];
        const preview = previewsByItem.get(Number(item.id));
        items.push({
          ...item,
          approvedPreviewUrl: preview?.imageUrl ?? null,
          approvedArtPreviewUrl: preview?.imageUrl ?? null,
          approvedPreviewStatus: preview?.status ?? null,
        });
        itemsByOrder.set(item.orderId, items);
      }
      return orderRows.map((order) => ({
        ...order,
        customerLastLogin: order.customerId ? lastLoginByCustomerId.get(order.customerId) ?? null : null,
        prepressItems: itemsByOrder.get(order.id) ?? [],
      }));
    }),
    updateOrderStatus: adminAnyProcedure
      .input(z.object({
        orderId: z.number(),
        newStatus: z.enum(["pagamento_aprovado", "pagamento_retirada", "liberado_para_analise", "analisando", "com_problemas", "em_producao", "pronto_entrega", "pronto_retirada", "saiu_entrega", "em_transporte", "entregue", "cancelado"]),
        notes: z.string().optional(),
        deliveryProtocol: z.object({ pickupType: z.enum(["cliente", "terceiros"]), responsibleName: z.string().min(1), cpf: z.string().min(1), relationship: z.string().optional(), deliveredAt: z.string() }).optional(),
        refundDetails: z.object({
          refundMethod: z.enum(["pix", "cartao_credito", "dinheiro", "credito_loja"]),
          transactionCode: z.string().trim().min(1),
          reason: z.string().trim().min(1),
        }).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        requireOrderOperationalAccess(ctx);
        const adminUser = (ctx as any).adminUser;
        const result = await updateOrderStatus(input.orderId, input.newStatus, input.notes, {
          id: adminUser?.adminId ?? adminUser?.id,
          name: adminUser?.name,
        }, input.deliveryProtocol, input.refundDetails);
        return result;
      }),

    // ── Arquivos do cliente por pedido ──────────────────────────────────────
    getOrderFiles: adminAnyProcedure
      .input(z.object({ orderId: z.number() }))
      .query(async ({ input, ctx }) => {
        requireOrderOperationalAccess(ctx);
        const db = await getDb();
        if (!db) return [];
        const { orderItems: oi } = await import("../drizzle/schema.js");
        const { eq, sql: drizzleSql } = await import("drizzle-orm");
        const rows = await db.select().from(oi).where(eq(oi.orderId, input.orderId));
        // Retorna apenas itens que possuem arquivo
        return rows
          .filter((r: any) => r.artFileUrl)
          .map((r: any) => ({
            id: r.id,
            productName: r.productName ?? "Produto",
            artFileUrl: r.artFileUrl,
            quantity: r.quantity,
          }));
      }),

    // ── Prévia de arte (admin envia imagem para o cliente ver) ──────────────
    getArtPreviews: publicProcedure
      .input(z.object({ orderId: z.number(), orderItemId: z.number().optional() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const { orderArtPreviews } = await import("../drizzle/schema.js");
        const { eq, and, desc } = await import("drizzle-orm");
        if (input.orderItemId != null) {
          return db.select().from(orderArtPreviews)
            .where(and(eq(orderArtPreviews.orderId, input.orderId), eq(orderArtPreviews.orderItemId, input.orderItemId)))
            .orderBy(desc(orderArtPreviews.createdAt));
        }
        return db.select().from(orderArtPreviews).where(eq(orderArtPreviews.orderId, input.orderId)).orderBy(desc(orderArtPreviews.createdAt));
      }),

    getArtPreviewsByToken: publicProcedure
      .input(z.object({ token: z.string() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return [];
        const { orders: ordersTable, orderArtPreviews } = await import("../drizzle/schema.js");
        const { eq, desc } = await import("drizzle-orm");
        const orderRows = await db.select().from(ordersTable).where(eq(ordersTable.guestToken, input.token)).limit(1);
        const order = orderRows[0] ?? null;
        if (!order) return [];
        return db.select().from(orderArtPreviews).where(eq(orderArtPreviews.orderId, order.id)).orderBy(desc(orderArtPreviews.createdAt));
      }),

    saveArtPreview: adminAnyProcedure
      .input(z.object({
        orderId: z.number(),
        orderItemId: z.number().optional(),
        imageUrl: z.string(),
        imageKey: z.string(),
        notes: z.string().optional(),
        status: z.string().max(64).optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const { orderArtPreviews } = await import("../drizzle/schema.js");
        // Suporta tanto admin_session (adminUser.adminId) quanto Manus OAuth (user.id)
        const uploadedBy = (ctx as any).adminUser?.adminId ?? (ctx as any).user?.id ?? 0;
        await db.insert(orderArtPreviews).values({
          orderId: input.orderId,
          orderItemId: input.orderItemId ?? null,
          imageUrl: input.imageUrl,
          imageKey: input.imageKey,
          uploadedBy,
          notes: input.notes ?? null,
          status: input.status ?? "enviada",
        });
        return { success: true };
      }),

    deleteArtPreview: adminAnyProcedure
      .input(z.object({ previewId: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const { orderArtPreviews } = await import("../drizzle/schema.js");
        const { eq } = await import("drizzle-orm");
        await db.delete(orderArtPreviews).where(eq(orderArtPreviews.id, input.previewId));
        return { success: true };
      }),

    // ── Histórico de logs por item ────────────────────────────────────────────────────────────────────────
    getOrderItemLogs: adminAnyProcedure
      .input(z.object({ orderItemId: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const { orderItemLogs: orderItemLogsT } = await import("../drizzle/schema.js");
        const { eq, asc } = await import("drizzle-orm");
        const logs = await db.select().from(orderItemLogsT)
          .where(eq(orderItemLogsT.orderItemId, input.orderItemId))
          .orderBy(asc(orderItemLogsT.createdAt));
        return logs;
      }),

    // ── Histórico de comunicações e exigências enviadas pelo operador ─────────────
    logOrderItemCommunication: adminAnyProcedure
      .input(z.object({
        orderId: z.number(),
        orderItemId: z.number(),
        details: z.string().min(1),
        action: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const { orderItemLogs: orderItemLogsT } = await import("../drizzle/schema.js");
        await db.insert(orderItemLogsT).values({
          orderId: input.orderId,
          orderItemId: input.orderItemId,
          action: input.action?.trim() || "Enviou exigência ao cliente",
          details: input.details.trim(),
          operatorName: (ctx as any).adminUser?.name ?? "Operador",
          createdAt: Date.now(),
        } as any);
        return { success: true };
      }),

    // ── Registrar log de download de arte pelo operador ────────────────────────────────────────────────────────────────────────
    logArtDownload: adminAnyProcedure
      .input(z.object({ orderItemId: z.number(), orderId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) return { success: false };
        try {
          const { orderItemLogs: orderItemLogsT } = await import("../drizzle/schema.js");
          const operatorName = (ctx as any).adminUser?.name ?? "Operador";
          await db.insert(orderItemLogsT).values({
            orderItemId: input.orderItemId,
            orderId: input.orderId,
            action: "O operador baixou a nova versão da arte",
            operatorName,
            createdAt: Date.now(),
          } as any);
        } catch (e) {
          console.error("[LOG] Erro ao registrar log de download:", e);
        }
        return { success: true };
      }),

    // ── Prazo de entrega ────────────────────────────────────────────────────────────────────────────────────
    setDeliveryDeadline: adminAnyProcedure
      .input(z.object({
        orderId: z.number(),
        // timestamp em ms (UTC) ou null para remover
        deadlineTs: z.number().nullable(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const { orders: ordersTable } = await import("../drizzle/schema.js");
        const { eq } = await import("drizzle-orm");
        await db.update(ordersTable)
          .set({ deliveryDeadline: input.deadlineTs } as any)
          .where(eq(ordersTable.id, input.orderId));
        return { success: true };
      }),
    // ── Reconciliação de itens do pedido (admin) ─────────────────────────────────────────────────────────
    addOrderItem: adminAnyProcedure
      .input(z.object({
        orderId: z.number(),
        productId: z.number().optional(),
        productName: z.string().min(1),
        quantity: z.number().min(1),
        priceAtOrder: z.number().min(0),
        selectedAttributes: z.string().optional(),
        notes: z.string().optional(),
      }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const { sql: sqlOp } = await import("drizzle-orm");
        await db.execute(sqlOp`
          INSERT INTO orderItems (orderId, productId, productName, quantity, priceAtOrder, selectedAttributes, notes)
          VALUES (${input.orderId}, ${input.productId ?? null}, ${input.productName}, ${input.quantity}, ${input.priceAtOrder},
            ${input.selectedAttributes ?? null}, ${input.notes ?? null})
        `);
        return { success: true };
      }),

    deleteOrderItem: adminAnyProcedure
      .input(z.object({ itemId: z.number() }))
      .mutation(async ({ input }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const { sql: sqlOp } = await import("drizzle-orm");
        await db.execute(sqlOp`DELETE FROM orderItems WHERE id = ${input.itemId}`);
        return { success: true };
      }),

    getMyOrdersFiltered: protectedProcedure
      .input(z.object({
        status: z.string().optional(),
        search: z.string().optional(),
        orderBy: z.enum(["newest", "oldest", "highest", "lowest"]).optional(),
      }))
      .query(async ({ ctx, input }) => {
        const orders = await getOrdersByUser(ctx.user.id);
        let filtered = orders as any[];
        // Filter by status
        if (input.status && input.status !== "all") {
          filtered = filtered.filter((o: any) => o.status === input.status);
        }
        // Filter by search (order number)
        if (input.search) {
          const q = input.search.toLowerCase();
          filtered = filtered.filter((o: any) =>
            o.orderNumber?.toLowerCase().includes(q)
          );
        }
        // Sort
        if (input.orderBy === "oldest") {
          filtered.sort((a: any, b: any) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        } else if (input.orderBy === "highest") {
          filtered.sort((a: any, b: any) => parseFloat(b.totalPrice) - parseFloat(a.totalPrice));
        } else if (input.orderBy === "lowest") {
          filtered.sort((a: any, b: any) => parseFloat(a.totalPrice) - parseFloat(b.totalPrice));
        } else {
          // newest (default)
          filtered.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        }
                return filtered;
      }),

    // ── Fluxo de Correção de Artes ──────────────────────────────────────────────────────────────────────────────
    saveArtCorrectionAction: adminAnyProcedure
      .input(z.object({
        orderItemId: z.number(),
        requireClientResend: z.boolean().optional(),
        sendProofForApproval: z.boolean().optional(),
        operatorNote: z.string().optional(),
        termText: z.string().optional(),
      }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const { orderItems, orders } = await import("../drizzle/schema.js");
        const { eq } = await import("drizzle-orm");
        const correctionAction = input.requireClientResend ? "resend" : (input.sendProofForApproval ? "proof" : null);
        
        // Atualiza o item com a ação e a nota do operador
        await db.update(orderItems)
          .set({
            requireClientResend: input.requireClientResend ?? false,
            sendProofForApproval: input.sendProofForApproval ?? false,
            correctionAction: correctionAction,
            operatorNote: input.operatorNote ?? null,
            termText: input.termText ?? null,
            // Muda o status de pré-impressão conforme a ação
            preProductionStatus: input.requireClientResend ? "com_problemas" : (input.sendProofForApproval ? "aguardando_aprovacao" : undefined),
          } as any)
          .where(eq(orderItems.id, input.orderItemId));
        
        // Busca o orderId para atualizar o status do pedido
        // NOTA: Removemos a transição automática para "analisando" aqui.
        // O status do pedido agora só muda para "com_problemas" se o operador exigir reenvio.
        // A mudança para "analisando" deve ser feita manualmente pelo operador.
        const itemRows = await db.select().from(orderItems).where(eq(orderItems.id, input.orderItemId)).limit(1);
        const item = itemRows[0];
        if (item?.orderId) {
          // Apenas muda para "com_problemas" se reenvio foi exigido
          const newOrderStatus = input.requireClientResend ? "com_problemas" : null;
          if (newOrderStatus) {
            await db.update(orders).set({ status: newOrderStatus } as any).where(eq(orders.id, item.orderId));
          }
        }
        
        // Registrar log de ação do operador
        try {
          const { orderItemLogs: orderItemLogsT2 } = await import("../drizzle/schema.js");
          const operatorName2 = (ctx as any).adminUser?.name ?? "Operador";
          const actionLabel2 = input.requireClientResend
            ? "Exigiu reenvio de arte"
            : (input.sendProofForApproval ? "Enviou prova para aprovação" : "Atualizou ação de correção");
          const details2 = [
            input.operatorNote?.trim() ? `Mensagem ao cliente:\n${input.operatorNote.trim()}` : null,
            input.termText?.trim() ? `Termo de responsabilidade:\n${input.termText.trim()}` : null,
          ].filter(Boolean).join("\n\n") || null;
          if (item?.orderId) {
            await db.insert(orderItemLogsT2).values({
              orderItemId: input.orderItemId,
              orderId: item.orderId,
              action: actionLabel2,
              details: details2,
              operatorName: operatorName2,
              createdAt: Date.now(),
            } as any);
          }
        } catch (logErr2) {
          console.error("[LOG] Erro ao registrar log de ação:", logErr2);
        }

        // Notifica o operador sobre o envio
        try {
          const { notifyOwner } = await import("./_core/notification.js");
          const productName = item?.productName ?? `Item #${input.orderItemId}`;
          const actionLabel = input.requireClientResend ? "Reenvio de Arte Solicitado" : "Prova Enviada para Aprovação";
          await notifyOwner({
            title: `📤 ${actionLabel}`,
            content: `Operador enviou ação "${actionLabel}" para o produto "${productName}" (Item ID: ${input.orderItemId}). O cliente será notificado.`,
          });
        } catch (e) {
          console.error("Erro ao notificar:", e);
        }

        // ── Enviar e-mail ao cliente ─────────────────────────────────────────
        try {
          if (item?.orderId) {
            const { orders: ordersT2, customerAccounts, users } = await import("../drizzle/schema.js");
            const { eq: eqEmail } = await import("drizzle-orm");
            const orderRows2 = await db.select().from(ordersT2).where(eqEmail(ordersT2.id, item.orderId)).limit(1);
            const order2 = orderRows2[0];
            if (order2) {
              const orderNumber = (order2 as any).orderNumber ?? String(order2.id);
              const productNameEmail = (item as any).productName ?? `Item #${input.orderItemId}`;
              const operatorNoteEmail = (input.operatorNote ?? null) as string | null;
              const SITE_URL = process.env.VITE_SITE_URL || "https://graficaapp-uwgro8uv.manus.space";
              const guestTokenEmail = (order2 as any).guestToken;
              const trackUrl = guestTokenEmail
                ? `${SITE_URL}/pedido/acompanhar/${guestTokenEmail}`
                : `${SITE_URL}/pedido/${order2.id}`;

              // Determinar e-mail e nome do cliente (3 caminhos em ordem de prioridade)
              let emailTo: string | null = null;
              let firstName = "Cliente";

              // 1) Conta de cliente (customerId)
              const customerId = (order2 as any).customerId;
              if (customerId) {
                const caRows = await db.select({ email: customerAccounts.email, firstName: customerAccounts.firstName })
                  .from(customerAccounts).where(eqEmail(customerAccounts.id, customerId)).limit(1);
                if (caRows[0]?.email) {
                  emailTo = caRows[0].email;
                  firstName = caRows[0].firstName || firstName;
                }
              }

              // 2) Usuário Manus (userId)
              if (!emailTo) {
                const userId = (order2 as any).userId;
                if (userId) {
                  const uRows = await db.select({ email: users.email, name: users.name })
                    .from(users).where(eqEmail(users.id, userId)).limit(1);
                  if (uRows[0]?.email) {
                    emailTo = uRows[0].email;
                    firstName = (uRows[0].name || firstName).split(" ")[0];
                  }
                }
              }

              // 3) E-mail de convidado
              if (!emailTo) {
                emailTo = (order2 as any).guestEmail ?? null;
                if (emailTo) firstName = ((order2 as any).guestName || firstName).split(" ")[0];
              }

              if (emailTo) {
                const { sendArtResendRequestEmail, sendProofForApprovalEmail } = await import("./emailService.js");
                if (input.requireClientResend) {
                  const result = await sendArtResendRequestEmail(emailTo, firstName, orderNumber, productNameEmail, operatorNoteEmail, trackUrl);
                  console.log(`[EMAIL] Reenvio de arte enviado para ${emailTo}:`, result);
                  // Registrar no histórico de e-mails
                  try {
                    await addEmailToHistory({
                      orderId: item.orderId,
                      orderItemId: input.orderItemId,
                      recipientEmail: emailTo,
                      recipientName: firstName,
                      emailType: 'art_resend_request',
                      subject: `⚠️ Reenvio de arte necessário — Pedido #${orderNumber}`,
                      templateName: 'sendArtResendRequestEmail',
                      operatorNote: operatorNoteEmail,
                      status: result.success ? 'sent' : 'failed',
                      errorMessage: result.success ? null : result.error,
                    });
                  } catch (e) {
                    console.error('[EMAIL] Erro ao registrar e-mail no histórico:', e);
                  }
                } else if (input.sendProofForApproval) {
                  // Buscar URL da prévia mais recente do item
                  const { orderArtPreviews } = await import("../drizzle/schema.js");
                  const { eq: eqPrev, desc: descPrev } = await import("drizzle-orm");
                  const previewRows = await db.select().from(orderArtPreviews)
                    .where(eqPrev((orderArtPreviews as any).orderItemId, input.orderItemId))
                    .orderBy(descPrev((orderArtPreviews as any).createdAt))
                    .limit(1);
                  const proofImageUrl = (previewRows[0] as any)?.imageUrl ?? null;
                  const result = await sendProofForApprovalEmail(emailTo, firstName, orderNumber, productNameEmail, operatorNoteEmail, proofImageUrl, trackUrl);
                  console.log(`[EMAIL] Prova para aprovação enviada para ${emailTo}:`, result);
                  // Registrar no histórico de e-mails
                  try {
                    await addEmailToHistory({
                      orderId: item.orderId,
                      orderItemId: input.orderItemId,
                      recipientEmail: emailTo,
                      recipientName: firstName,
                      emailType: 'proof_for_approval',
                      subject: `Sua prova de arte está pronta — Pedido #${orderNumber}`,
                      templateName: 'sendProofForApprovalEmail',
                      operatorNote: operatorNoteEmail,
                      proofImageUrl: proofImageUrl,
                      status: result.success ? 'sent' : 'failed',
                      errorMessage: result.success ? null : result.error,
                    });
                  } catch (e) {
                    console.error('[EMAIL] Erro ao registrar e-mail no histórico:', e);
                  }
                }
              } else {
                console.warn(`[EMAIL] Nenhum e-mail encontrado para o pedido ${orderNumber}`);
              }
            }
          }
        } catch (emailErr) {
          console.error("[EMAIL] Erro ao enviar e-mail ao cliente:", emailErr);
          // Não lançar erro — o e-mail é secundário, não deve bloquear a ação
        }

        return { success: true, correctionAction };
      }),

    getItemCorrectionAction: publicProcedure
      .input(z.object({ orderItemId: z.number() }))
      .query(async ({ input }) => {
        const db = await getDb();
        if (!db) return null;
        const { orderItems } = await import("../drizzle/schema.js");
        const { eq } = await import("drizzle-orm");
        const rows = await db.select().from(orderItems).where(eq(orderItems.id, input.orderItemId)).limit(1);
        const item = rows[0];
        if (!item) return null;
        return {
          requireClientResend: (item as any).requireClientResend ?? false,
          sendProofForApproval: (item as any).sendProofForApproval ?? false,
          correctionAction: (item as any).correctionAction ?? null,
          operatorNote: (item as any).operatorNote ?? null,
          termText: (item as any).termText ?? null,
          clientRefusalNote: (item as any).clientRefusalNote ?? null,
        };
      }),

    clientRefuseProof: publicProcedure
      .input(z.object({ orderItemId: z.number(), refusalNote: z.string().min(1) }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const { orderItems, orders, customerSessions } = await import("../drizzle/schema.js");
        const { eq, and, gt, inArray } = await import("drizzle-orm");

        // ── Valida propriedade do pedido quando cliente está logado ──
        const req = ctx.req as ExpressRequest;
        const customerToken = getCookieFromReq(req, "customer_session");
        if (customerToken) {
          const now = Date.now();
          const [session] = await db
            .select({ customerId: customerSessions.customerId })
            .from(customerSessions)
            .where(and(eq(customerSessions.token, customerToken), gt(customerSessions.expiresAt, now)))
            .limit(1);
          if (!session) throw new TRPCError({ code: "UNAUTHORIZED", message: "Sessão expirada. Faça login novamente." });
          // Verifica se o item pertence a um pedido do cliente
          const [itemCheck] = await db
            .select({ id: orderItems.id })
            .from(orderItems)
            .innerJoin(orders, eq(orderItems.orderId, orders.id))
            .where(and(eq(orderItems.id, input.orderItemId), eq(orders.customerId, session.customerId)))
            .limit(1);
          if (!itemCheck) throw new TRPCError({ code: "FORBIDDEN", message: "Pedido não encontrado ou sem permissão." });
        }

        // Salva a nota de recusa e volta o status para "com_problemas"
        await db.update(orderItems)
          .set({
            clientRefusalNote: input.refusalNote,
            preProductionStatus: "com_problemas",
            correctionAction: null,
          } as any)
          .where(eq(orderItems.id, input.orderItemId));

        // Busca o orderId e orderNumber para notificação
        const itemRows = await db
          .select()
          .from(orderItems)
          .innerJoin(orders, eq(orderItems.orderId, orders.id))
          .where(eq(orderItems.id, input.orderItemId))
          .limit(1);
        const item = (itemRows[0] as any)?.orderItems ?? (itemRows[0] as any);
        const order = (itemRows[0] as any)?.orders;
        const orderNumber = order?.orderNumber ?? item?.orderId ?? "";

        if (item?.orderId) {
          await db.update(orders).set({ status: "com_problemas" } as any).where(eq(orders.id, item.orderId));
        }

        // Notifica o operador com número do pedido e link direto
        try {
          const { notifyOwner } = await import("./_core/notification.js");
          const productName = item?.productName ?? `Item #${input.orderItemId}`;
          const SITE_URL = process.env.VITE_SITE_URL || "https://mariaimprime.com.br";
          const orderId = order?.id ?? item?.orderId ?? "";
          const adminOrderUrl = `${SITE_URL}/admin/pedidos/${orderId}`;
          await notifyOwner({
            title: "❌ Prova Recusada pelo Cliente",
            content: `O cliente recusou a prova do produto "${productName}" no pedido #${orderNumber}.\n\nMotivo: "${input.refusalNote}"\n\nAcesse o pedido diretamente: ${adminOrderUrl}`,
          });
        } catch (e) {
          console.error("Erro ao notificar:", e);
        }

        return { success: true, message: "Prova recusada. Operador será notificado." };
      }),

    clientResendArt: publicProcedure
      .input(z.object({ orderItemId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const { orderItems, orders, customerSessions } = await import("../drizzle/schema.js");
        const { eq, and, gt } = await import("drizzle-orm");

        // ── Valida propriedade do pedido quando cliente está logado ──
        const req = ctx.req as ExpressRequest;
        const customerToken = getCookieFromReq(req, "customer_session");
        if (customerToken) {
          const now = Date.now();
          const [session] = await db
            .select({ customerId: customerSessions.customerId })
            .from(customerSessions)
            .where(and(eq(customerSessions.token, customerToken), gt(customerSessions.expiresAt, now)))
            .limit(1);
          if (!session) throw new TRPCError({ code: "UNAUTHORIZED", message: "Sessão expirada. Faça login novamente." });
          const [itemCheck] = await db
            .select({ id: orderItems.id })
            .from(orderItems)
            .innerJoin(orders, eq(orderItems.orderId, orders.id))
            .where(and(eq(orderItems.id, input.orderItemId), eq(orders.customerId, session.customerId)))
            .limit(1);
          if (!itemCheck) throw new TRPCError({ code: "FORBIDDEN", message: "Pedido não encontrado ou sem permissão." });
        }

        // Busca informações do item e pedido
        const itemRows = await db
          .select()
          .from(orderItems)
          .innerJoin(orders, eq(orderItems.orderId, orders.id))
          .where(eq(orderItems.id, input.orderItemId))
          .limit(1);
        const item = (itemRows[0] as any)?.orderItems ?? (itemRows[0] as any);
        const order = (itemRows[0] as any)?.orders;
        const orderNumber = order?.orderNumber ?? item?.orderId ?? "";

        // Todo novo arquivo do cliente precisa permanecer destacado até que um
        // operador retome a revisão, sem ser confundido com a aprovação da prova.
        await db.update(orderItems)
          .set({
            preProductionStatus: "nova_arte_reenviada",
            requireClientResend: false,
            correctionAction: null,
          } as any)
          .where(eq(orderItems.id, input.orderItemId));

        // Notifica o operador com número do pedido e link direto
        try {
          const { notifyOwner } = await import("./_core/notification.js");
          const productName = item?.productName ?? `Item #${input.orderItemId}`;
          const SITE_URL = process.env.VITE_SITE_URL || "https://mariaimprime.com.br";
          const orderId = order?.id ?? item?.orderId ?? "";
          const adminOrderUrl = `${SITE_URL}/admin/pedidos/${orderId}`;
          await notifyOwner({
            title: "📨 Arte Reenviada pelo Cliente",
            content: `O cliente reenviou uma nova arte do produto "${productName}" no pedido #${orderNumber}. O item foi colocado em "Nova Arte Recebida" para revisão.\n\nAcesse o pedido diretamente: ${adminOrderUrl}`,
          });
        } catch (e) {
          console.error("Erro ao notificar operador:", e);
        }

        return { success: true, message: "Arte reenviada. Item encaminhado para Nova Arte Recebida." };
      }),

    clientApproveProof: publicProcedure
      .input(z.object({ orderItemId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const { orderItems, orders, customerSessions } = await import("../drizzle/schema.js");
        const { eq, and, gt } = await import("drizzle-orm");

        // ── Valida propriedade do pedido quando cliente está logado ──
        const req = ctx.req as ExpressRequest;
        const customerToken = getCookieFromReq(req, "customer_session");
        if (customerToken) {
          const now = Date.now();
          const [session] = await db
            .select({ customerId: customerSessions.customerId })
            .from(customerSessions)
            .where(and(eq(customerSessions.token, customerToken), gt(customerSessions.expiresAt, now)))
            .limit(1);
          if (!session) throw new TRPCError({ code: "UNAUTHORIZED", message: "Sessão expirada. Faça login novamente." });
          const [itemCheck] = await db
            .select({ id: orderItems.id })
            .from(orderItems)
            .innerJoin(orders, eq(orderItems.orderId, orders.id))
            .where(and(eq(orderItems.id, input.orderItemId), eq(orders.customerId, session.customerId)))
            .limit(1);
          if (!itemCheck) throw new TRPCError({ code: "FORBIDDEN", message: "Pedido não encontrado ou sem permissão." });
        }

        // Busca informações do item e pedido
        const itemRows = await db
          .select()
          .from(orderItems)
          .innerJoin(orders, eq(orderItems.orderId, orders.id))
          .where(eq(orderItems.id, input.orderItemId))
          .limit(1);
        const item = (itemRows[0] as any)?.orderItems ?? (itemRows[0] as any);
        const order = (itemRows[0] as any)?.orders;
        const orderNumber = order?.orderNumber ?? item?.orderId ?? "";

        await db.update(orderItems)
          .set({
            preProductionStatus: "arte_final_aprovada",
            correctionAction: null,          // limpa a prova pendente
            sendProofForApproval: false,     // reseta flag de prova
          } as any)
          .where(eq(orderItems.id, input.orderItemId));

        // Vincula a aprovação à prévia enviada para que a expedição use a imagem correta.
        const { orderArtPreviews } = await import("../drizzle/schema.js");
        await db.update(orderArtPreviews)
          .set({ status: "arte_final_aprovada", updatedAt: new Date() } as any)
          .where(and(
            eq(orderArtPreviews.orderItemId, input.orderItemId),
            inArray(orderArtPreviews.status, ["aguardando_aprovacao", "aguardando_aprovacao_cliente"]),
          ));

        // Notifica o operador com número do pedido e link direto
        try {
          const { notifyOwner } = await import("./_core/notification.js");
          const productName = item?.productName ?? `Item #${input.orderItemId}`;
          const SITE_URL = process.env.VITE_SITE_URL || "https://mariaimprime.com.br";
          const orderId = order?.id ?? item?.orderId ?? "";
          const adminOrderUrl = `${SITE_URL}/admin/pedidos/${orderId}`;
          await notifyOwner({
            title: "✅ Arte Aprovada pelo Cliente",
            content: `O cliente aprovou a prova da arte do produto "${productName}" no pedido #${orderNumber}. A produção pode ser iniciada!\n\nAcesse o pedido diretamente: ${adminOrderUrl}`,
          });
        } catch (e) {
          console.error("Erro ao notificar operador:", e);
        }

        return { success: true, message: "Arte aprovada! Produção iniciada" };
      }),

    // ─────────────────────────────────────────────────────────────────────────
    // Procedures para histórico de e-mails
    // ─────────────────────────────────────────────────────────────────────────
    getEmailHistory: publicProcedure
      .input(z.object({ orderId: z.number() }))
      .query(async ({ input }) => {
        return await getEmailHistory(input.orderId);
      }),

    getEmailHistoryByOrderItem: publicProcedure
      .input(z.object({ orderItemId: z.number() }))
      .query(async ({ input }) => {
        return await getEmailHistoryByOrderItem(input.orderItemId);
      }),

    /**
     * Retorna o estado agregado das artes de uma lista de pedidos.
     * Usado pelo Kanban para exibir tags visuais (⏳/⚠️/❌) nos cards.
     * artState:
     *   "waiting"  → operador enviou prova/correção, cliente ainda não respondeu
     *   "approved" → todos os itens aprovados pelo cliente
     *   "refused"  → pelo menos um item recusado pelo cliente
     *   "none"     → sem movimentação de arte
     */
    getOrdersArtStatus: publicProcedure
      .input(z.object({ orderIds: z.array(z.number()) }))
      .query(async ({ input }) => {
        if (!input.orderIds.length) return {};
        const db = await getDb();
        if (!db) return {};
        const { orderItems } = await import("../drizzle/schema.js");
        const { inArray: inArr } = await import("drizzle-orm");

        const rows = await db
          .select({
            orderId: orderItems.orderId,
            preProductionStatus: orderItems.preProductionStatus,
            correctionAction: orderItems.correctionAction,
            clientRefusalNote: orderItems.clientRefusalNote,
          })
          .from(orderItems)
          .where(inArr(orderItems.orderId, input.orderIds));

        // Agregar por pedido
        const result: Record<number, "waiting" | "approved" | "refused" | "none"> = {};
        for (const orderId of input.orderIds) {
          const items = rows.filter(r => r.orderId === orderId);
          if (!items.length) { result[orderId] = "none"; continue; }

          const hasRefused = items.some(i =>
            (i.preProductionStatus === "com_problemas" && i.clientRefusalNote)
          );
          const allApproved = items.every(i => i.preProductionStatus === "arte_final_aprovada");
          const hasWaiting = items.some(i =>
            i.correctionAction === "resend" ||
            i.correctionAction === "proof" ||
            i.preProductionStatus === "aguardando_aprovacao"
          );

          if (hasRefused) result[orderId] = "refused";
          else if (allApproved) result[orderId] = "approved";
          else if (hasWaiting) result[orderId] = "waiting";
          else result[orderId] = "none";
        }
        return result;
      }),

    /**
     * Envia pedido para produção — só permitido quando todos os itens
     * têm preProductionStatus === 'arte_final_aprovada'.
     */
    sendToProduction: adminAnyProcedure
      .input(z.object({ orderId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        requireOrderOperationalAccess(ctx);
        const db = await getDb();
        if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
        const { orderItems, orders } = await import("../drizzle/schema.js");
        const { eq } = await import("drizzle-orm");

        // Verifica se todos os itens estão aprovados
        const items = await db
          .select({ preProductionStatus: orderItems.preProductionStatus })
          .from(orderItems)
          .where(eq(orderItems.orderId, input.orderId));

        if (!items.length) throw new TRPCError({ code: "NOT_FOUND", message: "Pedido sem itens." });

        const allApproved = items.every(i =>
          i.preProductionStatus === "arte_final_aprovada" || i.preProductionStatus === "em_producao"
        );
        if (!allApproved) {
          throw new TRPCError({
            code: "PRECONDITION_FAILED",
            message: "Todos os itens precisam ter a arte aprovada pelo cliente antes de enviar para produção.",
          });
        }

        // Limpa correctionAction de todos os itens e atualiza status do pedido
        await db.update(orderItems)
          .set({ correctionAction: null } as any)
          .where(eq(orderItems.orderId, input.orderId));

        // Atualiza somente os itens aprovados; os que já estão em produção permanecem intactos.
        await db.update(orderItems)
          .set({ preProductionStatus: "em_producao" } as any)
          .where(and(eq(orderItems.orderId, input.orderId), eq(orderItems.preProductionStatus, "arte_final_aprovada")));

        await db.update(orders)
          .set({ status: "em_producao", productionStatus: "pendente" } as any)
          .where(eq(orders.id, input.orderId));
        await recordProductionStatusHistory(
          input.orderId,
          null,
          "pendente",
          { id: (ctx as any).adminUser?.adminId ?? (ctx as any).adminUser?.id, name: (ctx as any).adminUser?.name },
          "Entrada automática no Status de Produção ao enviar o pedido para produção.",
        );

        return { success: true };
      }),
  }),
  // ERP KPIs — Pedidos do dia, produção ativa, pedidos atrasados
  erp: router({
    getDashboardKPIs: adminAnyProcedure.query(async () => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "DB indisponível" });
      const { sql: sqlOp } = await import("drizzle-orm");
      // Pedidos do dia (criados hoje)
      const todayRows = await db.execute(sqlOp`
        SELECT COUNT(*) as count, COALESCE(SUM(totalPrice), 0) as revenue
        FROM orders
        WHERE DATE(createdAt) = CURDATE()
      `) as any;
      const todayData = (todayRows[0]?.[0] ?? { count: 0, revenue: 0 });
      // Produção ativa (em_producao)
      const inProductionRows = await db.execute(sqlOp`
        SELECT COUNT(*) as count FROM orders WHERE status = 'em_producao'
      `) as any;
      const inProductionCount = Number((inProductionRows[0]?.[0] ?? { count: 0 }).count);
      // Aguardando análise comercial, somente pedidos com pagamento confirmado.
      const pendingRows = await db.execute(sqlOp`
        SELECT COUNT(*) as count FROM orders WHERE paymentStatus = 'pago' AND status IN ('analisando', 'pagamento_aprovado', 'pagamento_retirada')
      `) as any;
      const pendingCount = Number((pendingRows[0]?.[0] ?? { count: 0 }).count);
      // Pedidos atrasados (deliveryDeadline < agora e não entregue/cancelado)
      const overdueRows = await db.execute(sqlOp`
        SELECT COUNT(*) as count FROM orders
        WHERE deliveryDeadline IS NOT NULL
        AND deliveryDeadline < UNIX_TIMESTAMP() * 1000
        AND status NOT IN ('entregue', 'cancelado')
      `) as any;
      const overdueCount = Number((overdueRows[0]?.[0] ?? { count: 0 }).count);
      // Pedidos com problemas
      const problemRows = await db.execute(sqlOp`
        SELECT COUNT(*) as count FROM orders WHERE status = 'com_problemas'
      `) as any;
      const problemCount = Number((problemRows[0]?.[0] ?? { count: 0 }).count);
      // Prontos para entrega/retirada
      const readyRows = await db.execute(sqlOp`
        SELECT COUNT(*) as count FROM orders WHERE status IN ('pronto_entrega', 'pronto_retirada')
      `) as any;
      const readyCount = Number((readyRows[0]?.[0] ?? { count: 0 }).count);
      // Últimos 5 pedidos atrasados
      const overdueOrdersRows = await db.execute(sqlOp`
        SELECT id, orderNumber, totalPrice, status, createdAt, deliveryDeadline, guestName, guestEmail
        FROM orders
        WHERE deliveryDeadline IS NOT NULL
        AND deliveryDeadline < UNIX_TIMESTAMP() * 1000
        AND status NOT IN ('entregue', 'cancelado')
        ORDER BY deliveryDeadline ASC
        LIMIT 5
      `) as any;
      const overdueOrders = (overdueOrdersRows[0] ?? []) as any[];
      // Pedidos em produção (lista)
      const inProductionOrdersRows = await db.execute(sqlOp`
        SELECT id, orderNumber, totalPrice, status, createdAt, deliveryDeadline, guestName, guestEmail
        FROM orders WHERE status = 'em_producao'
        ORDER BY createdAt ASC LIMIT 10
      `) as any;
      const inProductionOrders = (inProductionOrdersRows[0] ?? []) as any[];
      return {
        today: {
          count: Number(todayData.count),
          revenue: Number(todayData.revenue),
        },
        inProduction: inProductionCount,
        pending: pendingCount,
        overdue: overdueCount,
        problems: problemCount,
        ready: readyCount,
        overdueOrders,
        inProductionOrders,
      };
    }),
  }),

  // Procedures para Configuração dos Correios
  settings: router({
    // Obter configurações atuais
    getSettings: publicProcedure.query(async () => {
      const db = await getDb();
      const result = await (db as any).query(
        `SELECT * FROM storeSettings WHERE id = 1`
      );
      return result && result.length > 0 ? result[0] : null;
    }),

    // Atualizar configurações (admin only)
    updateSettings: protectedProcedure
      .input(
        z.object({
          originCEP: z.string().optional(),
          correiosUser: z.string().optional(),
          correiosPassword: z.string().optional(),
          correiosContractNumber: z.string().optional(),
          correiosPostalCard: z.string().optional(),
          senderStreet: z.string().optional(),
          senderNumber: z.string().optional(),
          senderComplement: z.string().optional(),
          senderNeighborhood: z.string().optional(),
          senderCity: z.string().optional(),
          senderState: z.string().optional(),
        })
      )
      .mutation(async ({ ctx, input }) => {
        if (ctx.user?.role !== "admin") {
          throw new TRPCError({ code: "FORBIDDEN" });
        }

        const db = await getDb();
        const updates: string[] = [];
        const values: any[] = [];

        if (input.originCEP !== undefined) {
          updates.push("originCEP = ?");
          values.push(input.originCEP);
        }
        if (input.correiosUser !== undefined) {
          updates.push("correiosUser = ?");
          values.push(input.correiosUser);
        }
        if (input.correiosPassword !== undefined) {
          updates.push("correiosPassword = ?");
          values.push(input.correiosPassword);
        }
        if (input.correiosContractNumber !== undefined) {
          updates.push("correiosContractNumber = ?");
          values.push(input.correiosContractNumber);
        }
        if (input.correiosPostalCard !== undefined) {
          updates.push("correiosPostalCard = ?");
          values.push(input.correiosPostalCard);
        }
        if (input.senderStreet !== undefined) {
          updates.push("senderStreet = ?");
          values.push(input.senderStreet);
        }
        if (input.senderNumber !== undefined) {
          updates.push("senderNumber = ?");
          values.push(input.senderNumber);
        }
        if (input.senderComplement !== undefined) {
          updates.push("senderComplement = ?");
          values.push(input.senderComplement);
        }
        if (input.senderNeighborhood !== undefined) {
          updates.push("senderNeighborhood = ?");
          values.push(input.senderNeighborhood);
        }
        if (input.senderCity !== undefined) {
          updates.push("senderCity = ?");
          values.push(input.senderCity);
        }
        if (input.senderState !== undefined) {
          updates.push("senderState = ?");
          values.push(input.senderState);
        }

        if (updates.length === 0) {
          return { success: false, message: "Nenhum campo para atualizar" };
        }

        // Inserir ou atualizar
        await (db as any).query(
          `INSERT INTO storeSettings (id, ${updates.map((u) => u.split(" = ")[0]).join(", ")}) 
           VALUES (1, ${values.map(() => "?").join(", ")}) 
           ON DUPLICATE KEY UPDATE ${updates.join(", ")}`,
          [1, ...values, ...values]
        );

        return { success: true, message: "Configurações atualizadas" };
      }),
    
  }),
});
export type AppRouter = typeof appRouter;
