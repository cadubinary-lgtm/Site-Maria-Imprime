import { asc, eq } from "drizzle-orm";
import { getDb } from "./db";
import { productPriceTiers } from "../drizzle/schema";

export type ProductPriceTierInput = {
  minQuantity: number;
  maxQuantity?: number | null;
  unitPrice: number;
};

export async function getProductPriceTiers(productId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return db.select().from(productPriceTiers)
    .where(eq(productPriceTiers.productId, productId))
    .orderBy(asc(productPriceTiers.minQuantity), asc(productPriceTiers.position));
}

export async function replaceProductPriceTiers(productId: number, tiers: ProductPriceTierInput[]) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const normalized = tiers.map((tier, position) => ({
    productId,
    minQuantity: Math.max(1, Math.floor(tier.minQuantity)),
    maxQuantity: tier.maxQuantity == null || tier.maxQuantity <= 0 ? null : Math.floor(tier.maxQuantity),
    unitPrice: Math.max(0, tier.unitPrice),
    position,
  }));
  for (let index = 1; index < normalized.length; index += 1) {
    if (normalized[index].minQuantity <= normalized[index - 1].minQuantity) {
      throw new Error("As faixas precisam estar em ordem crescente de quantidade mínima.");
    }
  }
  await db.transaction(async (tx) => {
    await tx.delete(productPriceTiers).where(eq(productPriceTiers.productId, productId));
    if (normalized.length > 0) await tx.insert(productPriceTiers).values(normalized as any);
  });
  return normalized;
}

export function resolveTierPrice(tiers: Array<{ minQuantity: number; maxQuantity: number | null; unitPrice: unknown }>, quantity: number) {
  const safeQuantity = Math.max(1, Math.floor(quantity));
  const eligible = tiers
    .filter((tier) => safeQuantity >= Number(tier.minQuantity) && (tier.maxQuantity == null || safeQuantity <= Number(tier.maxQuantity)))
    .sort((a, b) => Number(b.minQuantity) - Number(a.minQuantity));
  return eligible[0] ? Number(eligible[0].unitPrice) : null;
}

export function getNextTierMessage(tiers: Array<{ minQuantity: number; maxQuantity: number | null; unitPrice: unknown }>, quantity: number) {
  const safeQuantity = Math.max(1, Math.floor(quantity));
  const next = tiers
    .filter((tier) => Number(tier.minQuantity) > safeQuantity)
    .sort((a, b) => Number(a.minQuantity) - Number(b.minQuantity))[0];
  if (!next) return null;
  return `Adicione mais ${Number(next.minQuantity) - safeQuantity} unidades para ativar o preço de atacado e pagar menos por unidade!`;
}
