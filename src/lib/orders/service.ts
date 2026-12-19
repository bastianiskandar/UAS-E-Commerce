import 'server-only';

import { randomInt } from 'node:crypto';

import { and, asc, eq, gte, inArray, lt, sql } from 'drizzle-orm';

import { logAudit } from '@/lib/audit';
import { can } from '@/lib/auth/roles';
import type { CurrentUser } from '@/lib/auth/session';
import { db, schema, type Tx } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import { estimateCartWeightGrams, verifyShippingSelection } from '@/lib/shipping/rajaongkir';

/** A failure the buyer or staff member should read; the message is shown as-is. */
export class OrderError extends Error {}

const HOLD_HOURS = 24;
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

const { orders, orderItems, orderEvents, products, cartItems, payments } = schema;

function newCode(prefix: string): string {
  const now = new Date(Date.now() + 7 * 3_600_000); // date part in WIB
  const ymd = now.toISOString().slice(2, 10).replace(/-/g, '');
  const tail = Array.from({ length: 4 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
  return `${prefix}-${ymd}-${tail}`;
}

/** Drizzle wraps driver errors, so look at the cause chain for the constraint name. */
export function isUniqueViolation(err: unknown, constraint: string): boolean {
  for (let e: unknown = err; e; e = (e as { cause?: unknown }).cause) {
    const pgErr = e as { code?: string; constraint?: string; message?: string };
    if (pgErr.code === '23505' && (pgErr.constraint === constraint || pgErr.message?.includes(constraint))) return true;
  }
  return false;
}

export async function addEvent(tx: Tx, orderId: string, action: string, actorId: string | null, note?: string | null): Promise<void> {
  await tx.insert(orderEvents).values({ orderId, action, actorId, note: note ?? null });
}

/** Locks the order row for the rest of the transaction. */
async function lockOrder(tx: Tx, code: string): Promise<typeof orders.$inferSelect> {
  const [order] = await tx.select().from(orders).where(eq(orders.code, code)).for('update');
  if (!order) throw new OrderError('Pesanan tidak ditemukan.');
  return order;
}

/** Puts an order's quantities back on the shelf (only if they are still held). */
export async function releaseStock(tx: Tx, order: typeof orders.$inferSelect): Promise<void> {
  if (!order.stockReserved) return;
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
  for (const item of items) {
    await tx
      .update(products)
      .set({ stock: sql`${products.stock} + ${item.quantity}`, updatedAt: new Date() })
      .where(eq(products.id, item.productId));
  }
  await tx.update(orders).set({ stockReserved: false }).where(eq(orders.id, order.id));
}

/** Takes an order's quantities off the shelf again; false (and nothing changed) if any line is short. */
export async function reserveStockAgain(tx: Tx, order: typeof orders.$inferSelect): Promise<boolean> {
  if (order.stockReserved) return true;
  const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id)).orderBy(asc(orderItems.productId));
  try {
    await tx.transaction(async (sp) => {
      for (const item of items) {
        const done = await sp
          .update(products)
          .set({ stock: sql`${products.stock} - ${item.quantity}`, updatedAt: new Date() })
          .where(and(eq(products.id, item.productId), gte(products.stock, item.quantity)))
          .returning({ id: products.id });
        if (!done.length) throw new OrderError('short');
      }
      await sp.update(orders).set({ stockReserved: true }).where(eq(orders.id, order.id));
    });
    return true;
  } catch (err) {
    if (err instanceof OrderError) return false;
    throw err;
  }
}

/* ── Checkout ───────────────────────────────────────────────────── */

export interface CheckoutInput {
  fulfillment: 'pickup' | 'delivery';
  recipientName: string;
  recipientPhone: string;
  address: string | null;
  destinationId?: string | null;
  destinationLabel?: string | null;
  courierOption?: string | null;
  notes: string | null;
}

/**
 * Turns the buyer's cart into an order. Prices and RajaOngkir shipping fees
 * are verified on the server, never trusted from the browser, and stock is
 * taken off the shelf in the same transaction.
 */
export async function createOrderFromCart(user: CurrentUser, input: CheckoutInput): Promise<string> {
  const settings = await getSettings();
  if (input.fulfillment === 'delivery' && !input.address) throw new OrderError('Alamat pengiriman wajib diisi.');

  for (let attempt = 0; attempt < 3; attempt++) {
    const code = newCode(settings.orderPrefix);
    try {
      await db.transaction(async (tx) => {
        const lines = await tx
          .select({
            productId: products.id,
            name: products.name,
            unit: products.unit,
            price: products.price,
            stock: products.stock,
            minOrder: products.minOrder,
            isActive: products.isActive,
            quantity: cartItems.quantity,
          })
          .from(cartItems)
          .innerJoin(products, eq(products.id, cartItems.productId))
          .where(eq(cartItems.userId, user.id))
          .orderBy(asc(products.id))
          .for('update', { of: products });

        if (!lines.length) throw new OrderError('Keranjang masih kosong.');
        for (const l of lines) {
          if (!l.isActive) throw new OrderError(`${l.name} sudah tidak dijual. Hapus dari keranjang untuk melanjutkan.`);
          if (l.quantity < l.minOrder) throw new OrderError(`Minimal pembelian ${l.name} adalah ${l.minOrder} ${l.unit}.`);
          if (l.quantity > l.stock) {
            throw new OrderError(
              l.stock === 0 ? `${l.name} sedang habis.` : `Stok ${l.name} tinggal ${l.stock} ${l.unit}. Kurangi jumlahnya di keranjang.`,
            );
          }
        }

        const subtotal = lines.reduce((sum, l) => sum + l.price * l.quantity, 0);
        let shippingFee = 0;
        let selectedCourier: string | null = null;
        if (input.fulfillment === 'delivery') {
          const weightGrams = estimateCartWeightGrams(lines);
          try {
            const verified = await verifyShippingSelection({
              destinationId: input.destinationId ?? null,
              courierOption: input.courierOption ?? null,
              weightGrams,
              fallbackFee: settings.deliveryFee,
            });
            shippingFee = verified.fee;
            selectedCourier = verified.courierLabel;
          } catch (err) {
            throw new OrderError(err instanceof Error ? err.message : 'Gagal memverifikasi ongkos kirim.');
          }
        }

        const fullAddress =
          input.fulfillment === 'delivery'
            ? input.destinationLabel && !input.address?.includes(input.destinationLabel)
              ? `${input.address} (${input.destinationLabel})`
              : input.address
            : null;

        const [order] = await tx
          .insert(orders)
          .values({
            code,
            userId: user.id,
            status: 'pending_payment',
            subtotal,
            shippingFee,
            total: subtotal + shippingFee,
            fulfillment: input.fulfillment,
            recipientName: input.recipientName,
            recipientPhone: input.recipientPhone,
            address: fullAddress,
            courier: selectedCourier,
            notes: input.notes,
            expiresAt: new Date(Date.now() + HOLD_HOURS * 3_600_000),
            stockReserved: true,
          })
          .returning({ id: orders.id });

        await tx.insert(orderItems).values(
          lines.map((l) => ({
            orderId: order!.id,
            productId: l.productId,
            productName: l.name,
            unit: l.unit,
            unitPrice: l.price,
            quantity: l.quantity,
            subtotal: l.price * l.quantity,
          })),
        );
        for (const l of lines) {
          await tx
            .update(products)
            .set({ stock: sql`${products.stock} - ${l.quantity}`, updatedAt: new Date() })
            .where(eq(products.id, l.productId));
        }
        await tx.delete(cartItems).where(eq(cartItems.userId, user.id));
        await addEvent(tx, order!.id, 'created', user.id);
      });
      return code;
    } catch (err) {
      // A code collision is the only retryable failure.
      if (isUniqueViolation(err, 'orders_code_key')) continue;
      throw err;
    }
  }
  throw new OrderError('Pesanan gagal dibuat. Silakan coba lagi.');
}

/* ── Buyer actions ──────────────────────────────────────────────── */

export async function cancelOrder(user: CurrentUser, code: string): Promise<void> {
  await db.transaction(async (tx) => {
    const order = await lockOrder(tx, code);
    if (order.userId !== user.id) throw new OrderError('Pesanan tidak ditemukan.');
    if (order.status !== 'pending_payment') throw new OrderError('Hanya pesanan yang belum dibayar yang bisa dibatalkan.');
    await releaseStock(tx, order);
    await tx.update(orders).set({ status: 'cancelled', updatedAt: new Date() }).where(eq(orders.id, order.id));
    await tx
      .update(payments)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(and(eq(payments.orderId, order.id), eq(payments.status, 'pending')));
    await addEvent(tx, order.id, 'cancelled', user.id, 'Dibatalkan pembeli');
  });
}

/** Delivery validation: the buyer confirms receipt, or a validator confirms it for them. */
export async function completeOrder(actor: CurrentUser, code: string, note?: string): Promise<void> {
  await db.transaction(async (tx) => {
    const order = await lockOrder(tx, code);
    const isBuyer = order.userId === actor.id;
    if (!isBuyer && !can(actor.role, 'orders:complete')) throw new OrderError('Pesanan tidak ditemukan.');
    if (order.status !== 'shipped') throw new OrderError('Pesanan belum dikirim atau sudah selesai.');
    await tx
      .update(orders)
      .set({ status: 'completed', completedAt: new Date(), completedBy: actor.id, updatedAt: new Date() })
      .where(eq(orders.id, order.id));
    await addEvent(
      tx,
      order.id,
      'completed',
      actor.id,
      note || (isBuyer ? 'Barang diterima pembeli' : 'Pengiriman divalidasi petugas'),
    );
  });
}

/* ── Staff actions ──────────────────────────────────────────────── */

function assertStaff(actor: CurrentUser, permission: Parameters<typeof can>[1]): void {
  if (!can(actor.role, permission)) throw new OrderError('Anda tidak memiliki izin untuk tindakan ini.');
}

export async function validateOrder(actor: CurrentUser, code: string): Promise<void> {
  assertStaff(actor, 'orders:validate');
  await db.transaction(async (tx) => {
    const order = await lockOrder(tx, code);
    if (order.userId === actor.id) throw new OrderError('Pesanan milik sendiri harus divalidasi oleh petugas lain.');
    if (order.status !== 'paid') throw new OrderError('Hanya pesanan yang sudah dibayar yang bisa divalidasi.');
    if (order.needsRefund || !order.stockReserved) {
      throw new OrderError('Stok pesanan ini tidak tersedia. Tolak pesanan dan kembalikan dananya.');
    }
    await tx
      .update(orders)
      .set({ status: 'processing', validatedAt: new Date(), validatedBy: actor.id, updatedAt: new Date() })
      .where(eq(orders.id, order.id));
    await addEvent(tx, order.id, 'validated', actor.id);
  });
  await logAudit({ actorId: actor.id, action: 'order.validated', entity: 'order', entityId: code });
}

export async function rejectOrder(actor: CurrentUser, code: string, reason: string): Promise<void> {
  assertStaff(actor, 'orders:validate');
  await db.transaction(async (tx) => {
    const order = await lockOrder(tx, code);
    if (order.status !== 'paid') throw new OrderError('Hanya pesanan yang menunggu validasi yang bisa ditolak.');
    await releaseStock(tx, order);
    await tx
      .update(orders)
      .set({
        status: 'rejected',
        rejectedReason: reason,
        validatedAt: new Date(),
        validatedBy: actor.id,
        needsRefund: true,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id));
    await addEvent(tx, order.id, 'rejected', actor.id, reason);
  });
  await logAudit({ actorId: actor.id, action: 'order.rejected', entity: 'order', entityId: code, details: { reason } });
}

export async function shipOrder(actor: CurrentUser, code: string, courier: string | null, trackingNumber: string | null): Promise<void> {
  assertStaff(actor, 'orders:ship');
  await db.transaction(async (tx) => {
    const order = await lockOrder(tx, code);
    if (order.status !== 'processing') throw new OrderError('Pesanan harus divalidasi sebelum dikirim.');
    if (order.fulfillment === 'delivery' && !courier) throw new OrderError('Isi nama kurir atau pengantar.');
    await tx
      .update(orders)
      .set({
        status: 'shipped',
        shippedAt: new Date(),
        shippedBy: actor.id,
        courier: order.fulfillment === 'delivery' ? courier : null,
        trackingNumber: order.fulfillment === 'delivery' ? trackingNumber : null,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id));
    await addEvent(
      tx,
      order.id,
      order.fulfillment === 'delivery' ? 'shipped' : 'ready',
      actor.id,
      order.fulfillment === 'delivery' ? `Dikirim dengan ${courier}${trackingNumber ? ` (${trackingNumber})` : ''}` : 'Siap diambil di gudang',
    );
  });
  await logAudit({ actorId: actor.id, action: 'order.shipped', entity: 'order', entityId: code });
}

/** Records that money for a rejected or unfulfillable order was returned to the buyer. */
export async function markRefunded(actor: CurrentUser, code: string, note: string): Promise<void> {
  assertStaff(actor, 'orders:validate');
  await db.transaction(async (tx) => {
    const order = await lockOrder(tx, code);
    if (!order.needsRefund) throw new OrderError('Pesanan ini tidak menunggu pengembalian dana.');
    await tx.update(orders).set({ needsRefund: false, updatedAt: new Date() }).where(eq(orders.id, order.id));
    await tx
      .update(payments)
      .set({ status: 'refunded', updatedAt: new Date() })
      .where(and(eq(payments.orderId, order.id), eq(payments.status, 'paid')));
    await addEvent(tx, order.id, 'refunded', actor.id, note);
  });
  await logAudit({ actorId: actor.id, action: 'order.refunded', entity: 'order', entityId: code, details: { note } });
}

/* ── Housekeeping ───────────────────────────────────────────────── */

/**
 * Expires unpaid orders whose hold has run out and puts their stock back.
 * Called lazily from pages that list orders, so no background job is needed.
 * `beforeExpire` lets the payment layer re-check the provider first, in case
 * the buyer paid but the notification never reached this laptop.
 */
export async function expireStaleOrders(beforeExpire?: (code: string) => Promise<void>): Promise<number> {
  const stale = await db
    .select({ code: orders.code })
    .from(orders)
    .where(and(eq(orders.status, 'pending_payment'), lt(orders.expiresAt, new Date())))
    .limit(50);
  let expired = 0;
  for (const { code } of stale) {
    if (beforeExpire) {
      try {
        await beforeExpire(code);
      } catch (err) {
        console.error('[orders] payment re-check failed for', code, err);
          // Keep the reservation until the payment provider can be checked.
          continue;
      }
    }
    await db.transaction(async (tx) => {
      const order = await lockOrder(tx, code);
      if (order.status !== 'pending_payment' || order.expiresAt > new Date()) return;
      await releaseStock(tx, order);
      await tx.update(orders).set({ status: 'expired', updatedAt: new Date() }).where(eq(orders.id, order.id));
      await tx
        .update(payments)
        .set({ status: 'expired', updatedAt: new Date() })
        .where(and(eq(payments.orderId, order.id), inArray(payments.status, ['pending'])));
      await addEvent(tx, order.id, 'expired', null, 'Batas waktu pembayaran habis, stok dikembalikan');
      expired += 1;
    });
  }
  return expired;
}
