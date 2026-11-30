/**
 * Payment Router — Mercado Pago PIX + Credit Card
 */
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure, publicProcedure } from "./_core/trpc";
import { adminOrManusAuthProcedure } from "./routers-admin-auth";
import { getDb } from "./db";
import { orders, orderPayments, storeSettings } from "../drizzle/schema";
import { eq } from "drizzle-orm";
import {
  createPixPayment,
  createCardPayment,
  getPaymentStatus,
} from "./mercadopago";
import { settleApprovedOnlinePayment } from "./payment-settlement";

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function requireDb() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Banco de dados indisponível." });
  return db as NonNullable<typeof db>;
}

async function getMPAccessToken(): Promise<string> {
  try {
    const db = await getDb();
    if (!db) return process.env.MERCADO_PAGO_ACCESS_TOKEN || "";
    const rows = await db.select().from(storeSettings).limit(1);
    if (rows.length > 0 && rows[0].mercadopagoAccessToken) {
      return rows[0].mercadopagoAccessToken;
    }
  } catch { /* fall through */ }
  return process.env.MERCADO_PAGO_ACCESS_TOKEN || "";
}

async function getMPPublicKey(): Promise<string> {
  try {
    const db = await getDb();
    if (!db) return process.env.MERCADO_PAGO_PUBLIC_KEY || "";
    const rows = await db.select().from(storeSettings).limit(1);
    if (rows.length > 0 && rows[0].mercadopagoPublicKey) {
      return rows[0].mercadopagoPublicKey;
    }
  } catch { /* fall through */ }
  return process.env.MERCADO_PAGO_PUBLIC_KEY || "";
}

// ─── Router ──────────────────────────────────────────────────────────────────

export const paymentRouter = router({
  // Returns the public key for the frontend MP.js SDK
  getPublicKey: publicProcedure.query(async () => {
    const key = await getMPPublicKey();
    return { publicKey: key };
  }),

  getPublicSettings: publicProcedure.query(async () => {
    const db = await getDb();
    if (!db) return { pixEnabled: true, cardEnabled: false };
    const rows = await db.select({
      pixEnabled: storeSettings.mercadopagoPixEnabled,
      cardEnabled: storeSettings.mercadopagoCardEnabled,
    }).from(storeSettings).limit(1);
    return {
      pixEnabled: Number(rows[0]?.pixEnabled ?? 1) !== 0,
      cardEnabled: Number(rows[0]?.cardEnabled ?? 0) !== 0,
    };
  }),

  // ── PIX ──────────────────────────────────────────────────────────────────
  createPixPayment: publicProcedure
    .input(z.object({
      orderId: z.number(),
      payerCpf: z.string().optional(),
      payerEmail: z.string().email().optional(), // dados do formulário (guest)
      payerName: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const orderRows = await db.select().from(orders).where(eq(orders.id, input.orderId)).limit(1);
      if (!orderRows.length) throw new TRPCError({ code: "NOT_FOUND", message: "Pedido não encontrado" });
      const order = orderRows[0];

      const accessToken = await getMPAccessToken();
      const result = await createPixPayment({
        orderId: order.id,
        orderNumber: order.orderNumber,
        amount: Number(order.totalPrice),
        payerEmail: (ctx as any)?.user?.email || input.payerEmail || "cliente@mariaimprime.com.br",
        payerName: (ctx as any)?.user?.name || input.payerName || "Cliente",
        payerCpf: input.payerCpf,
        accessToken,
      });

      await db.insert(orderPayments).values({
        orderId: order.id,
        paymentId: result.paymentId,
        method: "pix",
        status: result.status,
        amount: String(order.totalPrice),
        qrCode: result.qrCode,
        qrCodeBase64: result.qrCodeBase64,
        expiresAt: result.expiresAt,
        createdAt: Date.now(),
      });

      if (result.status === "approved") {
        await settleApprovedOnlinePayment(db, { orderId: order.id, paymentMethod: "pix" });
      }

      return result;
    }),

  // ── Credit Card ───────────────────────────────────────────────────────────
  createCardPayment: publicProcedure
    .input(z.object({
      orderId: z.number(),
      token: z.string(),
      installments: z.number().min(1).max(12),
      paymentMethodId: z.string(),
      issuerId: z.string().optional(),
      payerCpf: z.string().optional(),
      payerEmail: z.string().email().optional(), // dados do formulário (guest)
      payerName: z.string().optional(),
    }))
    .mutation(async ({ input, ctx }) => {
      const db = await requireDb();
      const orderRows = await db.select().from(orders).where(eq(orders.id, input.orderId)).limit(1);
      if (!orderRows.length) throw new TRPCError({ code: "NOT_FOUND", message: "Pedido não encontrado" });
      const order = orderRows[0];

      const accessToken = await getMPAccessToken();
      const result = await createCardPayment({
        orderId: order.id,
        orderNumber: order.orderNumber,
        amount: Number(order.totalPrice),
        token: input.token,
        installments: input.installments,
        paymentMethodId: input.paymentMethodId,
        issuerId: input.issuerId,
        payerEmail: (ctx as any)?.user?.email || input.payerEmail || "cliente@mariaimprime.com.br",
        payerName: (ctx as any)?.user?.name || input.payerName || "Cliente",
        payerCpf: input.payerCpf,
        accessToken,
      });

      await db.insert(orderPayments).values({
        orderId: order.id,
        paymentId: result.paymentId,
        method: "credit_card",
        status: result.status,
        amount: String(order.totalPrice),
        installments: result.installments,
        lastFourDigits: result.lastFourDigits,
        createdAt: Date.now(),
      });

      // A aprovação imediata precisa também alimentar as contas recebidas.
      if (result.status === "approved") {
        await settleApprovedOnlinePayment(db, { orderId: order.id, paymentMethod: "cartao_credito" });
      }

      return result;
    }),

  // ── Poll PIX status ───────────────────────────────────────────────────────
  // PÚBLICA: o cliente precisa verificar o status mesmo sem sessão
  getPixStatus: publicProcedure
    .input(z.object({ paymentId: z.string() }))
    .query(async ({ input }) => {
      const accessToken = await getMPAccessToken();
      const result = await getPaymentStatus(input.paymentId, accessToken);
      const db = await requireDb();
      const [paymentRecord] = await db.select()
        .from(orderPayments)
        .where(eq(orderPayments.paymentId, input.paymentId))
        .limit(1);

      if (paymentRecord) {
        await db.update(orderPayments)
          .set({ status: result.status, updatedAt: Date.now() })
          .where(eq(orderPayments.id, paymentRecord.id));

        if (result.status === "approved" && paymentRecord.method === "pix") {
          await settleApprovedOnlinePayment(db, { orderId: paymentRecord.orderId, paymentMethod: "pix" });
        }
      }

      return result;
    }),

  // ── Get payment for order ─────────────────────────────────────────────────
  getOrderPayment: protectedProcedure
    .input(z.object({ orderId: z.number() }))
    .query(async ({ input }) => {
      const db = await requireDb();
      const rows = await db
        .select()
        .from(orderPayments)
        .where(eq(orderPayments.orderId, input.orderId))
        .orderBy(orderPayments.createdAt)
        .limit(1);
      return rows[0] || null;
    }),

  // ── Admin: get MP settings ────────────────────────────────────────────────
  getSettings: adminOrManusAuthProcedure.query(async () => {
    const db = await requireDb();
    const rows = await db.select().from(storeSettings).limit(1);
    const s = rows[0];
    return {
      hasAccessToken: !!(s?.mercadopagoAccessToken),
      publicKey: s?.mercadopagoPublicKey ?? "",
      sandbox: s?.mercadopagoSandbox == null ? true : Number(s.mercadopagoSandbox) !== 0,
      pixEnabled: s?.mercadopagoPixEnabled == null ? true : Number(s.mercadopagoPixEnabled) !== 0,
      cardEnabled: s?.mercadopagoCardEnabled == null ? true : Number(s.mercadopagoCardEnabled) !== 0,
      hasWebhookSecret: !!(s?.mercadopagoWebhookSecret),
    };
  }),

  // ── Admin: save MP settings ───────────────────────────────────────────────
  saveSettings: adminOrManusAuthProcedure
    .input(z.object({
      accessToken: z.string().optional(),
      publicKey: z.string(),
      sandbox: z.boolean(),
      pixEnabled: z.boolean(),
      cardEnabled: z.boolean(),
      webhookSecret: z.string().optional(),
    }))
    .mutation(async ({ input }) => {
      const db = await requireDb();
      const rows = await db.select().from(storeSettings).limit(1);
      const updateData: Record<string, unknown> = {
        mercadopagoPublicKey: input.publicKey,
        mercadopagoSandbox: input.sandbox,
        mercadopagoPixEnabled: input.pixEnabled,
        mercadopagoCardEnabled: input.cardEnabled,
      };
      if (input.accessToken) updateData.mercadopagoAccessToken = input.accessToken;
      if (input.webhookSecret) updateData.mercadopagoWebhookSecret = input.webhookSecret;

      if (rows.length > 0) {
        await db.update(storeSettings).set(updateData as any).where(eq(storeSettings.id, rows[0].id));
      } else {
        await db.insert(storeSettings).values(updateData as any);
      }
      return { ok: true };
    }),

  // ── Admin: test MP connection ─────────────────────────────────────────────
  testConnection: adminOrManusAuthProcedure.mutation(async () => {
    const accessToken = await getMPAccessToken();
    if (!accessToken) throw new TRPCError({ code: "BAD_REQUEST", message: "Access Token não configurado." });

    try {
      const resp = await fetch("https://api.mercadopago.com/users/me", {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json() as { email?: string; site_id?: string };
      const db = await requireDb();
      const rows = await db.select().from(storeSettings).limit(1);
      const sandbox = rows[0]?.mercadopagoSandbox ?? true;
      return { email: data.email ?? "Desconhecido", sandbox };
    } catch (err: any) {
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: `Falha na conexão: ${err.message}` });
    }
  }),
});
