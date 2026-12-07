import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { homePromotionSettings, logisticsSettings, products } from "../drizzle/schema";
import { DEFAULT_FREE_SHIPPING_BANNER, getPromotionParticipant, promotionFlag } from "../shared/free-shipping-promotion";
import { getDb } from "./db";
import { publicProcedure, router } from "./_core/trpc";
import { adminOrManusAuthProcedure } from "./routers-admin-auth";

const bannerAdminProcedure = adminOrManusAuthProcedure.use(({ ctx, next }) => {
  if (!["admin", "superadmin"].includes(String((ctx as any).adminUser?.role))) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Acesso restrito a administradores." });
  }
  return next({ ctx });
});

async function requireDb() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
  return db;
}

export const homePromotionRouter = router({
  getBanner: publicProcedure.query(async () => {
    const db = await requireDb();
    const [saved] = await db.select({ imageUrl: homePromotionSettings.imageUrl, isActive: homePromotionSettings.isActive })
      .from(homePromotionSettings).where(eq(homePromotionSettings.id, 1)).limit(1);
    return saved ? { ...saved, isActive: promotionFlag(saved.isActive) } : DEFAULT_FREE_SHIPPING_BANNER;
  }),

  saveBanner: bannerAdminProcedure.input(z.object({
    imageUrl: z.string().trim().min(1).max(4000).refine(value => value.startsWith("/manus-storage/") || /^https:\/\//i.test(value), "Envie uma imagem válida."),
    isActive: z.boolean(),
  })).mutation(async ({ input }) => {
    const db = await requireDb();
    await db.insert(homePromotionSettings).values({ id: 1, ...input })
      .onDuplicateKeyUpdate({ set: { ...input, updatedAt: new Date() } });
    return { success: true };
  }),

  getParticipants: publicProcedure.query(async () => {
    const db = await requireDb();
    // Somente os limites públicos da campanha; nunca retorna tokens de logística.
    const [global] = await db.select({
      enabled: logisticsSettings.freeShippingEnabled,
      minOrderValue: logisticsSettings.freeShippingMinOrderValue,
      maxWeightKg: logisticsSettings.freeShippingMaxWeightKg,
      maxDistanceKm: logisticsSettings.freeShippingMaxDistanceKm,
    }).from(logisticsSettings).limit(1);
    const rows = await db.select({
      id: products.id, name: products.name, cardSubtitle: products.cardSubtitle,
      isActive: products.isActive, freeShippingRules: products.freeShippingRules,
      globalFreeShippingEligible: products.globalFreeShippingEligible,
    }).from(products).where(eq(products.isActive, true));
    const participants = rows.map(product => getPromotionParticipant(product, promotionFlag(global?.enabled)))
      .filter((product): product is NonNullable<typeof product> => product !== null);
    return { products: participants, global: global && promotionFlag(global.enabled) ? global : null };
  }),
});
