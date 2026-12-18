import { desc, eq, sql } from 'drizzle-orm';
import { Sprout } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type React from 'react';

import { Badge, Card, EmptyState, PageHeader, StatCard } from '@/components/ui/display';
import { requireUser } from '@/lib/auth/session';
import { db, schema } from '@/lib/db';
import { formatDate, formatNumber, formatRupiah } from '@/lib/format';

export const metadata: Metadata = { title: 'Setoran saya' };

/** A farmer's own view: what they deposited and what the cooperative owes or has paid them. */
export default async function FarmerPage(): Promise<React.JSX.Element> {
  const user = await requireUser('/petani');
  if (user.role !== 'farmer') notFound();
  const [farmer] = await db.select().from(schema.farmers).where(eq(schema.farmers.userId, user.id)).limit(1);
  if (!farmer) {
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="Setoran saya" />
        <EmptyState icon={<Sprout className="h-5 w-5" />} title="Akun belum terhubung ke data petani">
          Minta pengurus koperasi menghubungkan akun ini dengan data petani Anda.
        </EmptyState>
      </div>
    );
  }

  const rows = await db
    .select({
      id: schema.deposits.id,
      quantity: schema.deposits.quantity,
      unitPrice: schema.deposits.unitPrice,
      total: schema.deposits.total,
      payoutStatus: schema.deposits.payoutStatus,
      paidAt: schema.deposits.paidAt,
      createdAt: schema.deposits.createdAt,
      productName: schema.products.name,
      unit: schema.products.unit,
    })
    .from(schema.deposits)
    .innerJoin(schema.products, eq(schema.products.id, schema.deposits.productId))
    .where(eq(schema.deposits.farmerId, farmer.id))
    .orderBy(desc(schema.deposits.createdAt))
    .limit(200);
  const [totals] = await db
    .select({
      unpaid: sql<number>`coalesce(sum(${schema.deposits.total}) filter (where ${schema.deposits.payoutStatus} = 'unpaid'), 0)::int`,
      paid: sql<number>`coalesce(sum(${schema.deposits.total}) filter (where ${schema.deposits.payoutStatus} = 'paid'), 0)::int`,
    })
    .from(schema.deposits)
    .where(eq(schema.deposits.farmerId, farmer.id));

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader eyebrow="Petani anggota" title="Setoran saya" description={farmer.village ?? undefined} />
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatCard label="Belum dibayar koperasi" value={formatRupiah(totals?.unpaid ?? 0)} tone="amber" />
        <StatCard label="Sudah dibayar" value={formatRupiah(totals?.paid ?? 0)} tone="green" />
        <StatCard label="Jumlah setoran" value={formatNumber(rows.length)} />
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={<Sprout className="h-5 w-5" />} title="Belum ada setoran" />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="border-b border-[var(--color-border)] text-left text-xs uppercase tracking-wider text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-3 font-semibold">Tanggal</th>
                <th className="px-4 py-3 font-semibold">Produk</th>
                <th className="px-4 py-3 text-right font-semibold">Jumlah</th>
                <th className="px-4 py-3 text-right font-semibold">Nilai</th>
                <th className="px-4 py-3 font-semibold">Pembayaran</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDate(r.createdAt)}</td>
                  <td className="px-4 py-3">{r.productName}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatNumber(r.quantity)} {r.unit}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatRupiah(r.total)}</td>
                  <td className="px-4 py-3">
                    {r.payoutStatus === 'paid' ? <Badge tone="green">Dibayar {formatDate(r.paidAt)}</Badge> : <Badge tone="amber">Belum dibayar</Badge>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
