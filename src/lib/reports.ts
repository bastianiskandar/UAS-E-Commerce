import 'server-only';

import { and, asc, desc, eq, gte, inArray, isNotNull, lte, sql } from 'drizzle-orm';

import { db, schema } from '@/lib/db';

const { orders, orderItems, products, deposits, farmers } = schema;

/** Orders whose money is with the cooperative (paid and not rejected/refunded). */
const REVENUE_STATUSES = ['paid', 'processing', 'shipped', 'completed'] as const;

/** Midnight today in WIB, as a UTC instant. */
export function startOfTodayWib(): Date {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 3_600_000);
  return new Date(Date.UTC(wib.getUTCFullYear(), wib.getUTCMonth(), wib.getUTCDate()) - 7 * 3_600_000);
}

export async function revenueBetween(from: Date, to: Date = new Date()): Promise<{ total: number; orders: number }> {
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${orders.total}), 0)::int`, orders: sql<number>`count(*)::int` })
    .from(orders)
    .where(and(inArray(orders.status, [...REVENUE_STATUSES]), isNotNull(orders.paidAt), gte(orders.paidAt, from), lte(orders.paidAt, to)));
  return { total: row?.total ?? 0, orders: row?.orders ?? 0 };
}

export async function lowStock(limit = 8): Promise<Array<{ id: string; name: string; unit: string; stock: number }>> {
  return db
    .select({ id: products.id, name: products.name, unit: products.unit, stock: products.stock })
    .from(products)
    .where(and(eq(products.isActive, true), lte(products.stock, 5)))
    .orderBy(asc(products.stock), asc(products.name))
    .limit(limit);
}

export async function farmerPayables(): Promise<Array<{ farmerId: string; name: string; village: string | null; total: number; count: number; oldest: Date }>> {
  return db
    .select({
      farmerId: farmers.id,
      name: farmers.name,
      village: farmers.village,
      total: sql<number>`sum(${deposits.total})::int`,
      count: sql<number>`count(*)::int`,
      oldest: sql<Date>`min(${deposits.createdAt})`,
    })
    .from(deposits)
    .innerJoin(farmers, eq(farmers.id, deposits.farmerId))
    .where(eq(deposits.payoutStatus, 'unpaid'))
    .groupBy(farmers.id)
    .orderBy(desc(sql`sum(${deposits.total})`));
}

export async function dailySales(days: number): Promise<Array<{ day: string; total: number; orders: number }>> {
  const from = new Date(startOfTodayWib().getTime() - (days - 1) * 86_400_000);
  const rows = await db
    .select({
      day: sql<string>`to_char(${orders.paidAt} AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD')`,
      total: sql<number>`sum(${orders.total})::int`,
      orders: sql<number>`count(*)::int`,
    })
    .from(orders)
    .where(and(inArray(orders.status, [...REVENUE_STATUSES]), isNotNull(orders.paidAt), gte(orders.paidAt, from)))
    .groupBy(sql`1`)
    .orderBy(sql`1`);
  const map = new Map(rows.map((r) => [r.day, r]));
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(from.getTime() + i * 86_400_000 + 7 * 3_600_000).toISOString().slice(0, 10);
    return { day: d, total: map.get(d)?.total ?? 0, orders: map.get(d)?.orders ?? 0 };
  });
}

export async function topProducts(from: Date, limit = 10): Promise<Array<{ name: string; unit: string; quantity: number; revenue: number }>> {
  return db
    .select({
      name: orderItems.productName,
      unit: orderItems.unit,
      quantity: sql<number>`sum(${orderItems.quantity})::int`,
      revenue: sql<number>`sum(${orderItems.subtotal})::int`,
    })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(inArray(orders.status, [...REVENUE_STATUSES]), isNotNull(orders.paidAt), gte(orders.paidAt, from)))
    .groupBy(orderItems.productName, orderItems.unit)
    .orderBy(desc(sql`sum(${orderItems.subtotal})`))
    .limit(limit);
}

export async function depositSummary(from: Date): Promise<{ total: number; paid: number; count: number }> {
  const [row] = await db
    .select({
      total: sql<number>`coalesce(sum(${deposits.total}), 0)::int`,
      paid: sql<number>`coalesce(sum(${deposits.total}) filter (where ${deposits.payoutStatus} = 'paid'), 0)::int`,
      count: sql<number>`count(*)::int`,
    })
    .from(deposits)
    .where(gte(deposits.createdAt, from));
  return { total: row?.total ?? 0, paid: row?.paid ?? 0, count: row?.count ?? 0 };
}
