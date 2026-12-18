import { asc, desc, eq } from 'drizzle-orm';
import type { Metadata } from 'next';
import Link from 'next/link';
import type React from 'react';

import { DepositForm, PayFarmerButton } from '@/components/admin/deposit-forms';
import { Badge, Card, PageHeader } from '@/components/ui/display';
import { can } from '@/lib/auth/roles';
import { requireStaff } from '@/lib/auth/session';
import { db, schema } from '@/lib/db';
import { formatDate, formatNumber, formatRupiah } from '@/lib/format';
import { farmerPayables } from '@/lib/reports';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Setoran petani' };

export default async function DepositsPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }): Promise<React.JSX.Element> {
  const user = await requireStaff('/admin/setoran', 'deposits:manage');
  const unpaidOnly = (await searchParams).filter === 'belum';
  const [farmers, products, payables, rows] = await Promise.all([
    db.select({ id: schema.farmers.id, name: schema.farmers.name, village: schema.farmers.village }).from(schema.farmers).where(eq(schema.farmers.isActive, true)).orderBy(asc(schema.farmers.name)),
    db.select({ id: schema.products.id, name: schema.products.name, unit: schema.products.unit, price: schema.products.price }).from(schema.products).orderBy(asc(schema.products.name)),
    farmerPayables(),
    db
      .select({
        id: schema.deposits.id,
        quantity: schema.deposits.quantity,
        unitPrice: schema.deposits.unitPrice,
        total: schema.deposits.total,
        payoutStatus: schema.deposits.payoutStatus,
        paidAt: schema.deposits.paidAt,
        notes: schema.deposits.notes,
        createdAt: schema.deposits.createdAt,
        farmerName: schema.farmers.name,
        productName: schema.products.name,
        unit: schema.products.unit,
      })
      .from(schema.deposits)
      .innerJoin(schema.farmers, eq(schema.farmers.id, schema.deposits.farmerId))
      .innerJoin(schema.products, eq(schema.products.id, schema.deposits.productId))
      .where(unpaidOnly ? eq(schema.deposits.payoutStatus, 'unpaid') : undefined)
      .orderBy(desc(schema.deposits.createdAt))
      .limit(100),
  ]);
  const canPay = can(user.role, 'deposits:payout');

  return (
    <div>
      <PageHeader title="Setoran petani" description="Catat hasil panen yang disetor petani. Stok produk bertambah otomatis, dan hak petani tercatat sampai dibayar." />
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-4">
          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 font-semibold">Catat setoran baru</h2>
            {farmers.length === 0 ? (
              <p className="text-sm text-[var(--color-text-secondary)]">
                Belum ada petani. <Link href="/admin/petani" className="font-semibold text-[var(--color-brand-700)] hover:underline">Tambah petani</Link> dulu.
              </p>
            ) : (
              <DepositForm farmers={farmers} products={products} />
            )}
          </Card>

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] px-5 py-3.5">
              <h2 className="font-semibold">Riwayat setoran</h2>
              <div className="flex gap-1.5 text-sm">
                {[
                  { key: '', label: 'Semua' },
                  { key: 'belum', label: 'Belum dibayar' },
                ].map((f) => (
                  <Link
                    key={f.key}
                    href={f.key ? `/admin/setoran?filter=${f.key}` : '/admin/setoran'}
                    className={cn(
                      'rounded-full px-3 py-1 font-medium',
                      (f.key === 'belum') === unpaidOnly ? 'bg-[var(--color-brand-600)] text-white' : 'bg-[var(--color-surface)] hover:bg-[var(--color-brand-50)]',
                    )}
                  >
                    {f.label}
                  </Link>
                ))}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="border-b border-[var(--color-border)] text-left text-xs uppercase tracking-wider text-[var(--color-text-muted)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Tanggal</th>
                    <th className="px-4 py-3 font-semibold">Petani</th>
                    <th className="px-4 py-3 font-semibold">Produk</th>
                    <th className="px-4 py-3 text-right font-semibold">Jumlah</th>
                    <th className="px-4 py-3 text-right font-semibold">Hak petani</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]">
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap px-4 py-2.5">{formatDate(r.createdAt)}</td>
                      <td className="px-4 py-2.5">{r.farmerName}</td>
                      <td className="px-4 py-2.5">
                        {r.productName}
                        {r.notes && <span className="block text-xs text-[var(--color-text-muted)]">{r.notes}</span>}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">
                        {formatNumber(r.quantity)} {r.unit}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">
                        {formatRupiah(r.total)}
                        <span className="block text-xs text-[var(--color-text-muted)]">@ {formatRupiah(r.unitPrice)}</span>
                      </td>
                      <td className="px-4 py-2.5">{r.payoutStatus === 'paid' ? <Badge tone="green">Dibayar</Badge> : <Badge tone="amber">Belum</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <Card className="h-fit p-5">
          <h2 className="font-semibold">Belum dibayar ke petani</h2>
          <p className="mb-4 mt-1 text-xs text-[var(--color-text-secondary)]">
            {canPay ? 'Tandai setelah uang diserahkan ke petani.' : 'Hanya admin yang bisa menandai pembayaran ke petani.'}
          </p>
          {payables.length === 0 ? (
            <p className="text-sm text-[var(--color-text-muted)]">Tidak ada tunggakan. Semua setoran sudah dibayar.</p>
          ) : (
            <ul className="divide-y divide-[var(--color-border)]">
              {payables.map((p) => (
                <li key={p.farmerId} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{p.name}</p>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      {p.count} setoran · sejak {formatDate(p.oldest)}
                    </p>
                    <p className="font-semibold tabular-nums">{formatRupiah(p.total)}</p>
                  </div>
                  {canPay && <PayFarmerButton farmerId={p.farmerId} name={p.name} total={p.total} />}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
