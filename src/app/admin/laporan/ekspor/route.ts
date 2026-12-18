import { and, asc, gte, inArray, isNotNull, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';

import { logAudit } from '@/lib/audit';
import { can } from '@/lib/auth/roles';
import { getCurrentUser } from '@/lib/auth/session';
import { db, schema } from '@/lib/db';
import { statusLabel } from '@/lib/orders/status';
import { startOfTodayWib } from '@/lib/reports';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Cells starting with = + - @ are prefixed so spreadsheet apps do not run them as formulas. */
function cell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET(request: Request): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user || !can(user.role, 'reports:view')) return new NextResponse('Not found', { status: 404 });

  const days = Number(new URL(request.url).searchParams.get('hari'));
  const range = [7, 30, 90].includes(days) ? days : 30;
  const from = new Date(startOfTodayWib().getTime() - (range - 1) * 86_400_000);

  const rows = await db
    .select({
      code: schema.orders.code,
      paidAt: schema.orders.paidAt,
      status: schema.orders.status,
      buyer: schema.users.name,
      fulfillment: schema.orders.fulfillment,
      product: schema.orderItems.productName,
      unit: schema.orderItems.unit,
      quantity: schema.orderItems.quantity,
      unitPrice: schema.orderItems.unitPrice,
      subtotal: schema.orderItems.subtotal,
      shippingFee: schema.orders.shippingFee,
      total: schema.orders.total,
    })
    .from(schema.orderItems)
    .innerJoin(schema.orders, eq(schema.orders.id, schema.orderItems.orderId))
    .innerJoin(schema.users, eq(schema.users.id, schema.orders.userId))
    .where(
      and(
        inArray(schema.orders.status, ['paid', 'processing', 'shipped', 'completed']),
        isNotNull(schema.orders.paidAt),
        gte(schema.orders.paidAt, from),
      ),
    )
    .orderBy(asc(schema.orders.paidAt), asc(schema.orders.code));

  const header = ['Kode pesanan', 'Tanggal bayar (WIB)', 'Status', 'Pembeli', 'Pengiriman', 'Produk', 'Satuan', 'Jumlah', 'Harga satuan', 'Subtotal', 'Ongkir pesanan', 'Total pesanan'];
  const lines = rows.map((r) =>
    [
      r.code,
      r.paidAt ? new Date(r.paidAt.getTime() + 7 * 3_600_000).toISOString().replace('T', ' ').slice(0, 16) : '',
      statusLabel(r.status, r.fulfillment),
      r.buyer,
      r.fulfillment === 'pickup' ? 'Ambil sendiri' : 'Diantar',
      r.product,
      r.unit,
      r.quantity,
      r.unitPrice,
      r.subtotal,
      r.shippingFee,
      r.total,
    ]
      .map(cell)
      .join(','),
  );
  await logAudit({ actorId: user.id, action: 'report.exported', details: { days: range, rows: rows.length } });

  // BOM so Excel opens the UTF-8 file with the right characters.
  const body = `﻿${[header.map(cell).join(','), ...lines].join('\r\n')}`;
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="penjualan-${range}-hari.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
