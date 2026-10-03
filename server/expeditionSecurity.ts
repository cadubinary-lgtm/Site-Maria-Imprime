import { createHmac, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { storeSettings } from "../drizzle/schema";
import { getDb } from "./db";
import { ENV } from "./_core/env";

const TOKEN_VERSION = "v1";
export const DEFAULT_EXPEDITION_MOBILE_PIN = "1234";
export const EXPEDITION_MOBILE_PIN = process.env.EXPEDITION_MOBILE_PIN || DEFAULT_EXPEDITION_MOBILE_PIN;

function secret() {
  if (!ENV.cookieSecret) {
    throw new Error("JWT_SECRET não configurado para os links seguros de expedição.");
  }
  return ENV.cookieSecret;
}

function payload(orderId: number, orderItemId: number) {
  return `${TOKEN_VERSION}:${orderId}:${orderItemId}`;
}

export function createExpeditionToken(orderId: number, orderItemId: number) {
  return createHmac("sha256", secret()).update(payload(orderId, orderItemId)).digest("base64url");
}

export function isValidExpeditionToken(orderId: number, orderItemId: number, token: string) {
  if (!token || !/^[A-Za-z0-9_-]{32,128}$/.test(token)) return false;
  const expected = createExpeditionToken(orderId, orderItemId);
  const received = Buffer.from(token);
  const actual = Buffer.from(expected);
  return received.length === actual.length && timingSafeEqual(received, actual);
}

export async function getExpeditionMobilePin() {
  const db = await getDb();
  if (!db) return DEFAULT_EXPEDITION_MOBILE_PIN;
  const [settings] = await db.select({ pin: storeSettings.expeditionMobilePin })
    .from(storeSettings)
    .where(eq(storeSettings.id, 1))
    .limit(1);
  const configuredPin = settings?.pin || EXPEDITION_MOBILE_PIN;
  return /^\d{4}$/.test(configuredPin) ? configuredPin : DEFAULT_EXPEDITION_MOBILE_PIN;
}

export async function isValidExpeditionPin(pin: string) {
  const activePin = await getExpeditionMobilePin();
  return /^\d{4}$/.test(pin)
    && /^\d{4}$/.test(activePin)
    && timingSafeEqual(Buffer.from(pin), Buffer.from(activePin));
}
