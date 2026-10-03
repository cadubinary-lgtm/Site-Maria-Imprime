import { createHmac, timingSafeEqual } from "node:crypto";
import { ENV } from "./_core/env";

const TOKEN_VERSION = "v1";
export const EXPEDITION_MOBILE_PIN = process.env.EXPEDITION_MOBILE_PIN || "1234";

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

export function isValidExpeditionPin(pin: string) {
  return /^\d{4}$/.test(pin)
    && /^\d{4}$/.test(EXPEDITION_MOBILE_PIN)
    && timingSafeEqual(Buffer.from(pin), Buffer.from(EXPEDITION_MOBILE_PIN));
}
