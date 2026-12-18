import 'server-only';

import { and, asc, count, desc, eq, ilike, inArray, or, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

import { db, schema } from '@/lib/db';
import { expireStaleOrders } from '@/lib/orders/service';
import type { OrderStatus } from '@/lib/orders/status';
import { syncOrderPayments } from '@/lib/payments/service';

const { orders, orderItems, orderEvents, payments, users } = schema;

/** Expire overdue unpaid orders, re-checking Midtrans first. Cheap when there is nothing to do. */
export async function housekeeping(): Promise<void> {
  await expireStaleOrders(syncOrderPayments);
}

export type OrderRow = Awaited<ReturnType<typeof listOrdersForUser>>[number];

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- row shape is inferred from the query
export async function listOrdersForUser(userId: string) {
  return db
    .select({
      code: orders.code,
      status: orders.status,
      fulfillment: orders.fulfillment,
      total: orders.total,
      createdAt: orders.createdAt,
      needsRefund: orders.needsRefund,
      itemCount: count(orderItems.id),
    })
    .from(orders)
    .leftJoin(orderItems, eq(orderItems.orderId, orders.id))
    .where(eq(orders.userId, userId))
    .groupBy(orders.id)
    .orderBy(desc(orders.createdAt))
    .limit(100);
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- row shape is inferred from the query
export async function getOrderDetail(code: string) {
  const [order] = await db
    .select({ order: orders, buyerName: users.name, buyerPhone: users.phone })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.userId))
    .where(eq(orders.code, code))
    .limit(1);
  if (!order) return null;

  const actor = alias(users, 'actor');
  const [items, events, paymentRows] = await Promise.all([
    db.select().from(orderItems).where(eq(orderItems.orderId, order.order.id)).orderBy(asc(orderItems.productName)),
    db
      .select({ id: orderEvents.id, action: orderEvents.action, note: orderEvents.note, createdAt: orderEvents.createdAt, actorName: actor.name })
      .from(orderEvents)
      .leftJoin(actor, eq(actor.id, orderEvents.actorId))
      .where(eq(orderEvents.orderId, order.order.id))
      .orderBy(asc(orderEvents.createdAt), asc(orderEvents.id)),
    db.select().from(payments).where(eq(payments.orderId, order.order.id)).orderBy(desc(payments.createdAt)),
  ]);
  return { ...order.order, buyerName: order.buyerName, buyerPhone: order.buyerPhone, items, events, payments: paymentRows };
}

export type OrderDetail = NonNullable<Awaited<ReturnType<typeof getOrderDetail>>>;

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- row shape is inferred from the query
export async function listOrdersForStaff(
  opts: { statuses?: OrderStatus[] | undefined; q?: string | undefined; refund?: boolean | undefined } = {},
) {
  const filters: SQL[] = [];
  if (opts.statuses?.length) filters.push(inArray(orders.status, opts.statuses));
  if (opts.refund) filters.push(eq(orders.needsRefund, true));
  const q = opts.q?.trim().slice(0, 60);
  if (q) {
    const term = `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
    filters.push(or(ilike(orders.code, term), ilike(orders.recipientName, term), ilike(users.name, term))!);
  }
  return db
    .select({
      code: orders.code,
      status: orders.status,
      fulfillment: orders.fulfillment,
      total: orders.total,
      createdAt: orders.createdAt,
      paidAt: orders.paidAt,
      needsRefund: orders.needsRefund,
      buyerName: users.name,
      recipientName: orders.recipientName,
      itemCount: count(orderItems.id),
    })
    .from(orders)
    .innerJoin(users, eq(users.id, orders.userId))
    .leftJoin(orderItems, eq(orderItems.orderId, orders.id))
    .where(filters.length ? and(...filters) : undefined)
    .groupBy(orders.id, users.id)
    .orderBy(desc(orders.createdAt))
    .limit(200);
}

export async function countOrdersByStatus(): Promise<Record<OrderStatus, number> & { refund: number }> {
  const rows = await db.select({ status: orders.status, n: count() }).from(orders).groupBy(orders.status);
  const [refund] = await db.select({ n: count() }).from(orders).where(eq(orders.needsRefund, true));
  const out = {
    pending_payment: 0,
    paid: 0,
    processing: 0,
    shipped: 0,
    completed: 0,
    cancelled: 0,
    rejected: 0,
    expired: 0,
    refund: refund?.n ?? 0,
  };
  for (const r of rows) out[r.status] = r.n;
  return out;
}
