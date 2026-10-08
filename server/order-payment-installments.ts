import { asc, eq } from "drizzle-orm";
import { orderPaymentInstallments } from "../drizzle/schema";

function roundMoney(value: number) {
  return Math.round(value * 100) / 100;
}

export async function ensureOrderPaymentInstallments(db: any, orderId: number, total: number) {
  const existing = await db.select().from(orderPaymentInstallments)
    .where(eq(orderPaymentInstallments.orderId, orderId))
    .orderBy(asc(orderPaymentInstallments.installmentNumber));
  if (existing.length >= 2) return existing;

  const signal = roundMoney(total / 2);
  const delivery = roundMoney(total - signal);
  if (!existing.some((item: any) => item.installmentNumber === 1)) {
    await db.insert(orderPaymentInstallments).values({
      orderId,
      installmentNumber: 1,
      kind: "sinal",
      amount: signal.toFixed(2),
      status: "pendente",
    } as any);
  }
  if (!existing.some((item: any) => item.installmentNumber === 2)) {
    await db.insert(orderPaymentInstallments).values({
      orderId,
      installmentNumber: 2,
      kind: "entrega",
      amount: delivery.toFixed(2),
      status: "aguardando_retirada",
    } as any);
  }
  return db.select().from(orderPaymentInstallments)
    .where(eq(orderPaymentInstallments.orderId, orderId))
    .orderBy(asc(orderPaymentInstallments.installmentNumber));
}

export async function syncOrderPaymentInstallments(
  db: any,
  orderId: number,
  total: number,
  amountPaid: number,
  paymentMethod: string,
  paidAt: number,
) {
  const installments = await ensureOrderPaymentInstallments(db, orderId, total);
  const signal = installments.find((item: any) => item.installmentNumber === 1);
  const delivery = installments.find((item: any) => item.installmentNumber === 2);
  const signalAmount = Number(signal?.amount ?? total / 2);
  const paid = roundMoney(amountPaid);

  if (signal && paid >= signalAmount - 0.005 && signal.status !== "pago") {
    await db.update(orderPaymentInstallments).set({
      status: "pago",
      paymentMethod,
      paidAt,
      updatedAt: new Date(paidAt),
    }).where(eq(orderPaymentInstallments.id, signal.id));
  }
  if (delivery && paid >= total - 0.005 && delivery.status !== "pago") {
    await db.update(orderPaymentInstallments).set({
      status: "pago",
      paymentMethod,
      paidAt,
      updatedAt: new Date(paidAt),
    }).where(eq(orderPaymentInstallments.id, delivery.id));
  }

  return db.select().from(orderPaymentInstallments)
    .where(eq(orderPaymentInstallments.orderId, orderId))
    .orderBy(asc(orderPaymentInstallments.installmentNumber));
}
