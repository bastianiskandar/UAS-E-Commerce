import { ChevronRight, Receipt, Search } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type React from 'react';

import { Badge, Card, EmptyState, PageHeader, StatusBadge } from '@/components/ui/display';
import { inputClass } from '@/components/ui/form';
import { requireStaff } from '@/lib/auth/session';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { countOrdersByStatus, housekeeping, listOrdersForStaff } from '@/lib/orders/queries';
import type { OrderStatus } from '@/lib/orders/status';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Pesanan' };

const TABS: Array<{ key: string; label: string; statuses?: OrderStatus[]; refund?: boolean }> = [
  { key: 'semua', label: 'Semua' },
  { key: 'paid', label: 'Perlu validasi', statuses: ['paid'] },
  { key: 'processing', label: 'Siap dikirim', statuses: ['processing'] },
  { key: 'shipped', label: 'Dikirim', statuses: ['shipped'] },
  { key: 'pending_payment', label: 'Belum dibayar', statuses: ['pending_payment'] },
  { key: 'completed', label: 'Selesai', statuses: ['completed'] },
  { key: 'refund', label: 'Pengembalian dana', refund: true },
  { key: 'closed', label: 'Batal/ditolak', statuses: ['cancelled', 'rejected', 'expired'] },
];

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }): Promise<React.JSX.Element> {
  await requireStaff('/admin/pesanan', 'orders:view_all');
  await housekeeping();
  const { status, q } = await searchParams;
  const tab = TABS.find((t) => t.key === status) ?? TABS[0]!;
  const query = typeof q === 'string' ? q.slice(0, 60) : undefined;
  const [orders, counts] = await Promise.all([
    listOrdersForStaff({ statuses: tab.statuses, refund: tab.refund, q: query }),
    countOrdersByStatus(),
  ]);
  const countFor = (t: (typeof TABS)[number]): number | null =>
    t.refund ? counts.refund : t.statuses?.length === 1 ? counts[t.statuses[0]!] : null;

  return (
    <div>
      <PageHeader title="Pesanan" description="Validasi pesanan yang sudah dibayar, kirim, lalu pastikan sampai ke pembeli." />

      <nav aria-label="Filter status" className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const n = countFor(t);
          return (
            <Link
              key={t.key}
              href={t.key === 'semua' ? '/admin/pesanan' : `/admin/pesanan?status=${t.key}`}
              className={cn(
                'flex flex-shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium',
                t.key === tab.key
                  ? 'border-[var(--color-brand-600)] bg-[var(--color-brand-600)] text-white'
                  : 'border-[var(--color-border-strong)] bg-[var(--color-surface-card)] hover:bg-[var(--color-brand-50)]',
              )}
            >
              {t.label}
              {n ? <span className={cn('text-xs', t.key === tab.key ? 'text-white/80' : 'text-[var(--color-text-muted)]')}>{n}</span> : null}
            </Link>
          );
        })}
      </nav>

      <form action="/admin/pesanan" className="mb-4" role="search">
        {status && <input type="hidden" name="status" value={status} />}
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" aria-hidden />
          <input type="search" name="q" defaultValue={query} placeholder="Cari kode pesanan atau nama pembeli" aria-label="Cari pesanan" className={cn(inputClass, 'pl-10')} />
        </div>
      </form>

      {orders.length === 0 ? (
        <EmptyState icon={<Receipt className="h-5 w-5" />} title="Tidak ada pesanan">
          Tidak ada pesanan dengan status ini.
        </EmptyState>
      ) : (
        <Card className="divide-y divide-[var(--color-border)]">
          {orders.map((o) => (
            <Link key={o.code} href={`/admin/pesanan/${o.code}`} className="flex items-center gap-4 px-4 py-3.5 hover:bg-[var(--color-surface)] sm:px-5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-semibold">{o.code}</span>
                  <StatusBadge status={o.status} fulfillment={o.fulfillment} />
                  {o.needsRefund && <Badge tone="red">Pengembalian dana</Badge>}
                  <Badge tone="gray">{o.fulfillment === 'pickup' ? 'Ambil sendiri' : 'Diantar'}</Badge>
                </div>
                <p className="mt-1 truncate text-sm text-[var(--color-text-muted)]">
                  {o.buyerName} · {o.itemCount} produk · {formatDateTime(o.createdAt)}
                </p>
              </div>
              <p className="whitespace-nowrap font-semibold">{formatRupiah(o.total)}</p>
              <ChevronRight className="h-4 w-4 text-[var(--color-text-muted)]" aria-hidden />
            </Link>
          ))}
        </Card>
      )}
    </div>
  );
}
