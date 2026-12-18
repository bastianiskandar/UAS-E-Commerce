import { FileDown } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type React from 'react';

import { buttonClass } from '@/components/ui/button';
import { Card, PageHeader, StatCard } from '@/components/ui/display';
import { requireStaff } from '@/lib/auth/session';
import { formatNumber, formatRupiah, formatRupiahShort } from '@/lib/format';
import { dailySales, depositSummary, farmerPayables, revenueBetween, startOfTodayWib, topProducts } from '@/lib/reports';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Laporan' };

const RANGES = [7, 30, 90] as const;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ hari?: string }> }): Promise<React.JSX.Element> {
  await requireStaff('/admin/laporan', 'reports:view');
  const requested = Number((await searchParams).hari);
  const days = (RANGES as readonly number[]).includes(requested) ? requested : 30;
  const from = new Date(startOfTodayWib().getTime() - (days - 1) * 86_400_000);
  const [revenue, daily, top, deposits, payables] = await Promise.all([
    revenueBetween(from),
    dailySales(days),
    topProducts(from),
    depositSummary(from),
    farmerPayables(),
  ]);
  const max = Math.max(1, ...daily.map((d) => d.total));
  const owed = payables.reduce((s, p) => s + p.total, 0);
  const margin = revenue.total - deposits.total;

  return (
    <div>
      <PageHeader
        title="Laporan"
        description="Penjualan dihitung dari pesanan yang sudah dibayar (tidak termasuk yang ditolak atau dibatalkan)."
        actions={
          <a href={`/admin/laporan/ekspor?hari=${days}`} className={buttonClass('outline')}>
            <FileDown className="h-4 w-4" aria-hidden />
            Unduh CSV
          </a>
        }
      />
      <nav aria-label="Periode" className="mb-5 flex gap-1.5">
        {RANGES.map((r) => (
          <Link
            key={r}
            href={`/admin/laporan?hari=${r}`}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-sm font-medium',
              r === days ? 'border-[var(--color-brand-600)] bg-[var(--color-brand-600)] text-white' : 'border-[var(--color-border-strong)] bg-[var(--color-surface-card)] hover:bg-[var(--color-brand-50)]',
            )}
          >
            {r} hari
          </Link>
        ))}
      </nav>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Penjualan" value={formatRupiahShort(revenue.total)} hint={`${formatNumber(revenue.orders)} pesanan`} tone="green" />
        <StatCard label="Rata-rata per pesanan" value={formatRupiahShort(revenue.orders ? revenue.total / revenue.orders : 0)} />
        <StatCard label="Setoran petani" value={formatRupiahShort(deposits.total)} hint={`${formatNumber(deposits.count)} setoran`} />
        <StatCard label="Belum dibayar ke petani" value={formatRupiahShort(owed)} hint="Semua periode" tone="amber" />
      </div>

      <Card className="mb-5 p-5">
        <h2 className="mb-1 font-semibold">Penjualan harian</h2>
        <p className="mb-4 text-xs text-[var(--color-text-muted)]">Berdasarkan tanggal pembayaran (WIB).</p>
        <div className="flex h-44 items-end gap-[3px]" role="img" aria-label={`Grafik penjualan ${days} hari terakhir`}>
          {daily.map((d) => (
            <div key={d.day} className="group relative flex h-full flex-1 flex-col justify-end">
              <div
                className="min-h-[2px] rounded-t bg-[var(--color-brand-400)] transition-colors group-hover:bg-[var(--color-brand-600)]"
                style={{ height: `${(d.total / max) * 100}%` }}
              />
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-[var(--color-brand-900)] px-2 py-1 text-[11px] text-white group-hover:block">
                {d.day.slice(8, 10)}/{d.day.slice(5, 7)}: {formatRupiah(d.total)} ({d.orders})
              </span>
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-[var(--color-text-muted)]">
          <span>
            {daily[0]?.day.slice(8, 10)}/{daily[0]?.day.slice(5, 7)}
          </span>
          <span>Hari ini</span>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <h2 className="border-b border-[var(--color-border)] px-5 py-3.5 font-semibold">Produk terlaris</h2>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-[var(--color-border)]">
              {top.map((t) => (
                <tr key={`${t.name}-${t.unit}`}>
                  <td className="px-5 py-2.5">{t.name}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-[var(--color-text-secondary)]">
                    {formatNumber(t.quantity)} {t.unit}
                  </td>
                  <td className="px-5 py-2.5 text-right font-medium tabular-nums">{formatRupiah(t.revenue)}</td>
                </tr>
              ))}
              {top.length === 0 && (
                <tr>
                  <td className="px-5 py-4 text-[var(--color-text-muted)]">Belum ada penjualan di periode ini.</td>
                </tr>
              )}
            </tbody>
          </table>
        </Card>
        <Card className="p-5 text-sm">
          <h2 className="mb-3 font-semibold">Perputaran dana periode ini</h2>
          <dl className="space-y-2">
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-secondary)]">Uang masuk dari penjualan</dt>
              <dd className="font-medium tabular-nums">{formatRupiah(revenue.total)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-secondary)]">Nilai setoran petani (hak petani)</dt>
              <dd className="font-medium tabular-nums">{formatRupiah(deposits.total)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-secondary)]">Sudah dibayarkan ke petani</dt>
              <dd className="font-medium tabular-nums">{formatRupiah(deposits.paid)}</dd>
            </div>
            <div className="flex justify-between border-t border-[var(--color-border)] pt-2 font-semibold">
              <dt>Selisih penjualan dan setoran</dt>
              <dd className="tabular-nums">{formatRupiah(margin)}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-[var(--color-text-muted)]">
            Selisih ini perkiraan kasar: penjualan dan setoran di periode yang sama belum tentu barang yang sama.
          </p>
        </Card>
      </div>
    </div>
  );
}
