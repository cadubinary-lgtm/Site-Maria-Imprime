import { eq } from "drizzle-orm";
import { getDb } from "./db";
import { storeSettings } from "../drizzle/schema";

export const DEFAULT_CARD_FEE_PERCENTAGE = 0;

export function calculateCardPriceFromBase(basePrice: number, feePercentage: number): number {
  const safeBase = Number.isFinite(basePrice) ? Math.max(0, basePrice) : 0;
  const safeFee = Number.isFinite(feePercentage) ? Math.max(0, feePercentage) : DEFAULT_CARD_FEE_PERCENTAGE;
  return Math.round(safeBase * (1 + safeFee / 100) * 100) / 100;
}

export async function getGlobalCardFeePercentage(): Promise<number> {
  const db = await getDb();
  if (!db) return DEFAULT_CARD_FEE_PERCENTAGE;
  const [settings] = await db.select({ cardFeePercentage: storeSettings.cardFeePercentage })
    .from(storeSettings)
    .where(eq(storeSettings.id, 1))
    .limit(1);
  const value = Number(settings?.cardFeePercentage ?? DEFAULT_CARD_FEE_PERCENTAGE);
  return Number.isFinite(value) ? Math.max(0, value) : DEFAULT_CARD_FEE_PERCENTAGE;
}
