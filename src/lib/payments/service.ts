import 'server-only';

import { and, desc, eq } from 'drizzle-orm';

import type { CurrentUser } from '@/lib/auth/session';
import { db, schema } from '@/lib/db';
import { addEvent, OrderError, reserveStockAgain } from '@/lib/orders/service';
import { PAYMENT_METHOD_LABELS } from '@/lib/orders/status';
import { channelFromRaw, enabledPaymentsFor, type PaymentChannel } from '@/lib/payments/channels';
import {
  amountOf,
  createSnapTransaction,
  getTransactionStatus,
  midtransConfig,
  outcomeOf,
  type MidtransStatus,
  type PaymentOutcome,
} from '@/lib/payments/midtrans';

const { orders, orderItems, payments } = schema;

/**
 * Simulation lets the store be demonstrated without Midtrans keys. It must be
 * switched on explicitly (PAYMENT_SIMULATION=1) and is ignored once real keys
 * are configured, so a live store can never be "paid" without money moving.
 */
export function paymentMode(): 'midtrans' | 'simulation' | 'disabled' {
  if (midtransConfig()) return 'midtrans';
  if (process.env.PAYMENT_SIMULATION === '1') return 'simulation';
  return 'disabled';
}

export type StartPaymentResult =
  | { mode: 'midtrans'; token: string; redirectUrl: string; clientKey: string; snapJsUrl: string; channel: PaymentChannel }
  | { mode: 'simulation' };

/** Opens (or reuses) a payment for an unpaid order owned by the user. */
export async function startPayment(user: CurrentUser, code: string, origin: string, channel: PaymentChannel): Promise<StartPaymentResult> {
  const mode = paymentMode();
  if (mode === 'disabled') throw new OrderError('Pembayaran online belum diaktifkan oleh koperasi.');

  const [order] = await db.select().from(orders).where(eq(orders.code, code)).limit(1);
  if (!order || order.userId !== user.id) throw new OrderError('Pesanan tidak ditemukan.');
  if (order.status !== 'pending_payment') throw new OrderError('Pesanan ini tidak menunggu pembayaran.');
  const minutesLeft = (order.expiresAt.getTime() - Date.now()) / 60_000;
  if (minutesLeft < 5) throw new OrderError('Batas waktu pembayaran hampir habis. Buat pesanan baru.');

  if (mode === 'simulation') return { mode };

  const config = midtransConfig()!;
  const [existing] = await db
    .select()
    .from(payments)
    .where(and(eq(payments.orderId, order.id), eq(payments.provider, 'midtrans'), eq(payments.status, 'pending')))
    .orderBy(desc(payments.createdAt))
    .limit(1);
  if (existing?.snapToken) {
    return { mode, token: existing.snapToken, redirectUrl: existing.redirectUrl ?? '', clientKey: config.clientKey, snapJsUrl: config.snapJsUrl, channel: channelFromRaw(existing.raw) };
  }

  const attempts = await db.select({ id: payments.id }).from(payments).where(eq(payments.orderId, order.id));
  const providerRef = `${order.code}-${attempts.length + 1}`;
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
  const snapItems = items.map((i) => ({ id: i.productId.slice(0, 50), name: i.productName, price: i.unitPrice, quantity: i.quantity }));
  if (order.shippingFee > 0) {
    snapItems.push({
      id: 'ongkir',
      name: (order.courier ? `Ongkir ${order.courier}` : 'Ongkos kirim').slice(0, 50),
      price: order.shippingFee,
      quantity: 1,
    });
  }

  const enabledPayments = enabledPaymentsFor(channel);
  const snap = await createSnapTransaction(config, {
    orderId: providerRef,
    grossAmount: order.total,
    items: snapItems,
    customer: { name: order.recipientName, phone: order.recipientPhone, email: user.email },
    expiryMinutes: minutesLeft,
    ...(enabledPayments && { enabledPayments }),
    finishUrl: `${origin}/pesanan/${encodeURIComponent(order.code)}?bayar=selesai`,
  });

  await db.transaction(async (tx) => {
    await tx.insert(payments).values({
      orderId: order.id,
      provider: 'midtrans',
      providerRef,
      snapToken: snap.token,
      redirectUrl: snap.redirectUrl,
      status: 'pending',
      amount: order.total,
      raw: { requestedChannel: channel },
    });
    await addEvent(tx, order.id, 'payment_started', user.id);
  });
  return { mode, token: snap.token, redirectUrl: snap.redirectUrl, clientKey: config.clientKey, snapJsUrl: config.snapJsUrl, channel };
}

/**
 * Applies a payment result to the payment and its order, exactly once.
 * The amount must match what this store asked for; anything else is ignored
 * and logged, so a tampered or mismatched notification cannot mark an order paid.
 */
export async function applyPaymentResult(
  providerRef: string,
  outcome: PaymentOutcome,
  amount: number,
  details: { method?: string | null; raw?: unknown },
): Promise<void> {
  await db.transaction(async (tx) => {
    const [payment] = await tx.select().from(payments).where(eq(payments.providerRef, providerRef)).for('update');
    if (!payment) {
      console.warn('[payments] unknown payment reference', providerRef);
      return;
    }
    if (amount !== payment.amount) {
      console.error('[payments] amount mismatch for', providerRef, { expected: payment.amount, got: amount });
      return;
    }
    const [order] = await tx.select().from(orders).where(eq(orders.id, payment.orderId)).for('update');
    if (!order) return;

    const now = new Date();
    if (outcome !== 'paid') {
      if (payment.status === 'pending' && outcome !== 'pending') {
        await tx.update(payments).set({ status: outcome, raw: details.raw ?? null, updatedAt: now }).where(eq(payments.id, payment.id));
      }
      if (outcome === 'refunded' && payment.status === 'paid') {
        await tx.update(payments).set({ status: 'refunded', raw: details.raw ?? null, updatedAt: now }).where(eq(payments.id, payment.id));
      }
      return;
    }

    if (payment.status === 'paid') return; // already applied
    await tx
      .update(payments)
      .set({ status: 'paid', method: details.method ?? null, raw: details.raw ?? null, paidAt: now, updatedAt: now })
      .where(eq(payments.id, payment.id));

    const methodLabel = details.method ? PAYMENT_METHOD_LABELS[details.method] ?? details.method : 'online';
    if (order.status === 'pending_payment') {
      await tx.update(orders).set({ status: 'paid', paidAt: now, updatedAt: now }).where(eq(orders.id, order.id));
      await addEvent(tx, order.id, 'paid', null, `Pembayaran diterima (${methodLabel})`);
      return;
    }
    if (order.status === 'expired' || order.status === 'cancelled') {
      // Money arrived after the hold ended. Take the stock back if it is still there.
      const reserved = await reserveStockAgain(tx, order);
      await tx
        .update(orders)
        .set({ status: 'paid', paidAt: now, needsRefund: !reserved, updatedAt: now })
        .where(eq(orders.id, order.id));
      await addEvent(tx, order.id, 'paid', null, `Pembayaran diterima (${methodLabel}) setelah batas waktu`);
      if (!reserved) await addEvent(tx, order.id, 'stock_unavailable', null, 'Stok sudah terjual. Tolak pesanan dan kembalikan dana.');
      return;
    }
    // Paid twice for an order that is already paid or further along: flag for a refund.
    await tx.update(orders).set({ needsRefund: true, updatedAt: now }).where(eq(orders.id, order.id));
    await addEvent(tx, order.id, 'paid', null, `Pembayaran ganda diterima (${methodLabel}). Kembalikan kelebihan dana.`);
  });
}

/** Applies a status fetched from (or pushed by) Midtrans. */
export async function applyMidtransStatus(status: MidtransStatus): Promise<void> {
  await applyPaymentResult(status.order_id, outcomeOf(status), amountOf(status), { method: status.payment_type ?? null, raw: status });
}

/**
 * Asks Midtrans for the latest status of every pending payment on the order.
 * This is how payments are confirmed when the store runs on a laptop that
 * Midtrans cannot reach with its HTTP notification.
 */
export async function syncOrderPayments(code: string): Promise<void> {
  const config = midtransConfig();
  if (!config) return;
  const pending = await db
    .select({ providerRef: payments.providerRef })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .where(and(eq(orders.code, code), eq(payments.provider, 'midtrans'), eq(payments.status, 'pending')));
  for (const { providerRef } of pending) {
    const status = await getTransactionStatus(config, providerRef);
    if (status) await applyMidtransStatus(status);
  }
}

/** Demo-only payment (PAYMENT_SIMULATION=1 and no Midtrans keys). */
export async function simulatePayment(user: CurrentUser, code: string): Promise<void> {
  if (paymentMode() !== 'simulation') throw new OrderError('Mode simulasi tidak aktif.');
  const [order] = await db.select().from(orders).where(eq(orders.code, code)).limit(1);
  if (!order || order.userId !== user.id) throw new OrderError('Pesanan tidak ditemukan.');
  if (order.status !== 'pending_payment') throw new OrderError('Pesanan ini tidak menunggu pembayaran.');
  const attempts = await db.select({ id: payments.id }).from(payments).where(eq(payments.orderId, order.id));
  const providerRef = `${order.code}-${attempts.length + 1}`;
  await db.insert(payments).values({ orderId: order.id, provider: 'simulation', providerRef, status: 'pending', amount: order.total });
  await applyPaymentResult(providerRef, 'paid', order.total, { method: 'simulation', raw: { simulated: true } });
}
