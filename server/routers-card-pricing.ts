import { z } from "zod";
import { eq } from "drizzle-orm";
import { router, publicProcedure } from "./_core/trpc";
import { adminOrManusAuthProcedure } from "./routers-admin-auth";
import { getDb } from "./db";
import { storeSettings } from "../drizzle/schema";
import { DEFAULT_CARD_FEE_PERCENTAGE } from "./card-pricing";

export const cardPricingRouter = router({
  getPublic: publicProcedure.query(async () => {
    const db = await getDb();
    if (!db) return { cardFeePercentage: DEFAULT_CARD_FEE_PERCENTAGE };
    const [settings] = await db.select({ cardFeePercentage: storeSettings.cardFeePercentage })
      .from(storeSettings).where(eq(storeSettings.id, 1)).limit(1);
    const value = Number(settings?.cardFeePercentage ?? DEFAULT_CARD_FEE_PERCENTAGE);
    return { cardFeePercentage: Number.isFinite(value) ? Math.max(0, value) : DEFAULT_CARD_FEE_PERCENTAGE };
  }),
  getAdmin: adminOrManusAuthProcedure.query(async () => {
    const db = await getDb();
    if (!db) return { cardFeePercentage: DEFAULT_CARD_FEE_PERCENTAGE };
    const [settings] = await db.select({ cardFeePercentage: storeSettings.cardFeePercentage })
      .from(storeSettings).where(eq(storeSettings.id, 1)).limit(1);
    return { cardFeePercentage: Number(settings?.cardFeePercentage ?? DEFAULT_CARD_FEE_PERCENTAGE) };
  }),
  update: adminOrManusAuthProcedure
    .input(z.object({ cardFeePercentage: z.number().min(0).max(100).finite() }))
    .mutation(async ({ input }) => {
      const db = await getDb();
      if (!db) throw new Error("Banco de dados indisponível");
      await db.insert(storeSettings).values({ id: 1, cardFeePercentage: input.cardFeePercentage.toFixed(3) } as any)
        .onDuplicateKeyUpdate({ set: { cardFeePercentage: input.cardFeePercentage.toFixed(3) } as any });
      return { success: true, cardFeePercentage: input.cardFeePercentage };
    }),
});
