import { createHmac, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { storeSettings } from "../drizzle/schema";
import { getDb } from "./db";
import { ENV } from "./_core/env";

const TOKEN_VERSION = "v2";
export const DEFAULT_EXPEDITION_QR_EXPIRATION_DAYS = 30;

function secret() {
  if (!ENV.cookieSecret) throw new Error("JWT_SECRET não configurado para os links seguros de expedição.");
  return ENV.cookieSecret;
}

function payload(orderId: number, orderItemId: number, issuedAt: number) {
  return `${TOKEN_VERSION}:${orderId}:${orderItemId}:${issuedAt}`;
}

export function createExpeditionToken(orderId: number, orderItemId: number, issuedAt = Date.now()) {
  const body = payload(orderId, orderItemId, issuedAt);
  const signature = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${Buffer.from(body).toString("base64url")}.${signature}`;
}

export function readExpeditionToken(token: string) {
  if (!token || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{32,128}$/.test(token)) return null;
  const [encodedBody, signature] = token.split(".");
  const body = Buffer.from(encodedBody, "base64url").toString("utf8");
  const expectedSignature = createHmac("sha256", secret()).update(body).digest("base64url");
  const received = Buffer.from(signature);
  const expected = Buffer.from(expectedSignature);
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;
  const [version, orderId, orderItemId, issuedAt] = body.split(":");
  const parsed = { version, orderId: Number(orderId), orderItemId: Number(orderItemId), issuedAt: Number(issuedAt) };
  if (parsed.version !== TOKEN_VERSION || !Number.isInteger(parsed.orderId) || !Number.isInteger(parsed.orderItemId) || !Number.isFinite(parsed.issuedAt)) return null;
  return parsed;
}

export function isValidExpeditionToken(orderId: number, orderItemId: number, token: string) {
  const parsed = readExpeditionToken(token);
  return Boolean(parsed && parsed.orderId === orderId && parsed.orderItemId === orderItemId);
}

export async function getExpeditionSecuritySettings() {
  const db = await getDb();
  if (!db) return { qrExpirationDays: DEFAULT_EXPEDITION_QR_EXPIRATION_DAYS };
  const [settings] = await db.select({
    qrExpirationDays: storeSettings.expeditionQrExpirationDays,
  }).from(storeSettings).where(eq(storeSettings.id, 1)).limit(1);
  const days = Number(settings?.qrExpirationDays);
  return { qrExpirationDays: Number.isFinite(days) && days >= 1 && days <= 3650 ? Math.floor(days) : DEFAULT_EXPEDITION_QR_EXPIRATION_DAYS };
}

export async function isExpeditionTokenExpired(token: string) {
  const parsed = readExpeditionToken(token);
  if (!parsed) return true;
  const { qrExpirationDays } = await getExpeditionSecuritySettings();
  return Date.now() - parsed.issuedAt > qrExpirationDays * 24 * 60 * 60 * 1000;
}
