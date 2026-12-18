import { ChevronRight, Receipt } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type React from 'react';

import { ButtonLink } from '@/components/ui/button';
import { Badge, Card, EmptyState, PageHeader, StatusBadge } from '@/components/ui/display';
import { requireUser } from '@/lib/auth/session';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { housekeeping, listOrdersForUser } from '@/lib/orders/queries';

export const metadata: Metadata = { title: 'Pesanan saya' };

export default async function OrdersPage(): Promise<React.JSX.Element> {
  const user = await requireUser('/pesanan');
  await housekeeping();
  const orders = await listOrdersForUser(user.id);

  return (
    <div>
      <PageHeader title="Pesanan saya" description="Pantau status pembayaran, validasi, dan pengiriman pesanan Anda." />
      {orders.length === 0 ? (
        <EmptyState icon={<Receipt className="h-5 w-5" />} title="Belum ada pesanan" action={<ButtonLink href="/produk">Mulai belanja</ButtonLink>}>
          Pesanan yang Anda buat akan muncul di sini.
        </EmptyState>
      ) : (
        <Card className="divide-y divide-[var(--color-border)]">
          {orders.map((o) => (
            <Link key={o.code} href={`/pesanan/${o.code}`} className="flex items-center gap-4 px-4 py-4 hover:bg-[var(--color-surface)] sm:px-5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-semibold">{o.code}</span>
                  <StatusBadge status={o.status} fulfillment={o.fulfillment} />
                  {o.needsRefund && <Badge tone="red">Pengembalian dana</Badge>}
                </div>
                <p className="mt-1 text-sm text-[var(--color-text-muted)]">
                  {formatDateTime(o.createdAt)} · {o.itemCount} produk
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
