import { AlertTriangle, HandCoins, Package, PackageCheck, Receipt, Wallet } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type React from 'react';

import { Badge, Card, PageHeader, StatCard, StatusBadge } from '@/components/ui/display';
import { can } from '@/lib/auth/roles';
import { requireStaff } from '@/lib/auth/session';
import { formatNumber, formatRelative, formatRupiah, formatRupiahShort } from '@/lib/format';
import { countOrdersByStatus, housekeeping, listOrdersForStaff } from '@/lib/orders/queries';
import { farmerPayables, lowStock, revenueBetween, startOfTodayWib } from '@/lib/reports';

export const metadata: Metadata = { title: 'Ringkasan' };

export default async function AdminHome(): Promise<React.JSX.Element> {
  const user = await requireStaff('/admin');
  await housekeeping();
  const today = startOfTodayWib();
  const [counts, todaySales, monthSales, low, payables, recent, refunds] = await Promise.all([
    countOrdersByStatus(),
    revenueBetween(today),
    revenueBetween(new Date(today.getTime() - 29 * 86_400_000)),
    lowStock(),
    farmerPayables(),
    listOrdersForStaff(),
    listOrdersForStaff({ refund: true }),
  ]);
  const owed = payables.reduce((s, p) => s + p.total, 0);
  const hourWib = (new Date().getUTCHours() + 7) % 24;
  const greeting = hourWib < 4 ? 'Selamat malam' : hourWib < 11 ? 'Selamat pagi' : hourWib < 15 ? 'Selamat siang' : hourWib < 18 ? 'Selamat sore' : 'Selamat malam';

  const todo: Array<{ href: string; label: string; count: number; show: boolean }> = [
    { href: '/admin/pesanan?status=paid', label: 'pesanan menunggu validasi', count: counts.paid, show: can(user.role, 'orders:validate') },
    { href: '/admin/pesanan?status=processing', label: 'pesanan siap dikemas dan dikirim', count: counts.processing, show: can(user.role, 'orders:ship') },
    { href: '/admin/pesanan?status=shipped', label: 'pesanan menunggu konfirmasi diterima', count: counts.shipped, show: can(user.role, 'orders:complete') },
    { href: '/admin/pesanan?status=refund', label: 'pesanan perlu pengembalian dana', count: counts.refund, show: can(user.role, 'orders:validate') },
  ].filter((t) => t.show && t.count > 0);

  return (
    <div>
      <PageHeader eyebrow={greeting} title={user.name} description="Ringkasan toko koperasi hari ini." />

      {todo.length > 0 && (
        <div className="mb-6 grid gap-2 sm:grid-cols-2">
          {todo.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="flex items-center gap-3 rounded-xl border border-[#fde68a] bg-[var(--color-amber-100)] px-4 py-3 text-sm font-medium text-[#92400e] hover:border-[#f59e0b]"
            >
              <span className="grid h-8 min-w-8 place-items-center rounded-lg bg-white px-2 font-bold">{t.count}</span>
              {t.label}
            </Link>
          ))}
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Penjualan hari ini" value={formatRupiahShort(todaySales.total)} hint={`${todaySales.orders} pesanan dibayar`} icon={<Wallet className="h-4 w-4" />} tone="green" />
        <StatCard label="Penjualan 30 hari" value={formatRupiahShort(monthSales.total)} hint={`${monthSales.orders} pesanan`} icon={<Receipt className="h-4 w-4" />} />
        <StatCard label="Perlu divalidasi" value={formatNumber(counts.paid)} hint="Sudah dibayar pembeli" icon={<PackageCheck className="h-4 w-4" />} tone="blue" />
        <StatCard label="Belum dibayar ke petani" value={formatRupiahShort(owed)} hint={`${payables.length} petani`} icon={<HandCoins className="h-4 w-4" />} tone="amber" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] px-5 py-3.5">
            <h2 className="font-semibold">Pesanan terbaru</h2>
            {can(user.role, 'orders:view_all') && (
              <Link href="/admin/pesanan" className="text-sm font-semibold text-[var(--color-brand-700)] hover:underline">
                Semua pesanan
              </Link>
            )}
          </div>
          <ul className="divide-y divide-[var(--color-border)]">
            {recent.slice(0, 8).map((o) => (
              <li key={o.code}>
                <Link href={`/admin/pesanan/${o.code}`} className="flex items-center gap-3 px-5 py-3 hover:bg-[var(--color-surface)]">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold">{o.code}</span>
                      <StatusBadge status={o.status} fulfillment={o.fulfillment} />
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--color-text-muted)]">
                      {o.buyerName} · {formatRelative(o.createdAt)}
                    </p>
                  </div>
                  <span className="whitespace-nowrap text-sm font-semibold">{formatRupiah(o.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[var(--color-amber-400)]" aria-hidden />
              <h2 className="font-semibold">Stok menipis</h2>
            </div>
            {low.length === 0 ? (
              <p className="text-sm text-[var(--color-text-muted)]">Semua produk masih punya stok cukup.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {low.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3">
                    <Link href={`/admin/produk/${p.id}`} className="truncate hover:text-[var(--color-brand-700)]">
                      {p.name}
                    </Link>
                    {p.stock === 0 ? <Badge tone="red">Habis</Badge> : <Badge tone="amber">{p.stock} {p.unit}</Badge>}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <HandCoins className="h-4 w-4 text-[var(--color-brand-600)]" aria-hidden />
              <h2 className="font-semibold">Hak petani yang belum dibayar</h2>
            </div>
            {payables.length === 0 ? (
              <p className="text-sm text-[var(--color-text-muted)]">Semua setoran sudah dibayar.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {payables.slice(0, 6).map((p) => (
                  <li key={p.farmerId} className="flex items-center justify-between gap-3">
                    <span className="truncate">{p.name}</span>
                    <span className="font-semibold tabular-nums">{formatRupiah(p.total)}</span>
                  </li>
                ))}
              </ul>
            )}
            {can(user.role, 'deposits:manage') && (
              <Link href="/admin/setoran" className="mt-3 inline-block text-sm font-semibold text-[var(--color-brand-700)] hover:underline">
                Kelola setoran
              </Link>
            )}
          </Card>

          {refunds.length > 0 && can(user.role, 'orders:validate') && (
            <Card className="border-[#fecaca] p-5">
              <div className="mb-3 flex items-center gap-2">
                <Package className="h-4 w-4 text-[var(--color-danger-400)]" aria-hidden />
                <h2 className="font-semibold">Perlu pengembalian dana</h2>
              </div>
              <ul className="space-y-2 text-sm">
                {refunds.map((o) => (
                  <li key={o.code} className="flex justify-between gap-3">
                    <Link href={`/admin/pesanan/${o.code}`} className="font-mono hover:text-[var(--color-brand-700)]">
                      {o.code}
                    </Link>
                    <span className="font-semibold">{formatRupiah(o.total)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
