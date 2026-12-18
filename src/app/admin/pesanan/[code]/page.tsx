import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type React from 'react';

import { StaffOrderActions } from '@/components/admin/order-actions';
import { OrderDelivery, OrderItems, OrderTimeline } from '@/components/orders/order-parts';
import { Badge, Card, StatusBadge } from '@/components/ui/display';
import { Alert } from '@/components/ui/form';
import { ORDER_CODE } from '@/lib/actions';
import { can } from '@/lib/auth/roles';
import { requireStaff } from '@/lib/auth/session';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { getOrderDetail } from '@/lib/orders/queries';
import { PAYMENT_METHOD_LABELS } from '@/lib/orders/status';
import { formatPhone } from '@/lib/utils/phone';

type Props = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Pesanan ${(await params).code}` };
}

const PAYMENT_STATUS: Record<string, { label: string; tone: 'green' | 'amber' | 'gray' | 'red' }> = {
  paid: { label: 'Lunas', tone: 'green' },
  pending: { label: 'Menunggu', tone: 'amber' },
  expired: { label: 'Kedaluwarsa', tone: 'gray' },
  cancelled: { label: 'Dibatalkan', tone: 'gray' },
  failed: { label: 'Gagal', tone: 'red' },
  refunded: { label: 'Dikembalikan', tone: 'gray' },
};

export default async function AdminOrderPage({ params }: Props): Promise<React.JSX.Element> {
  const { code } = await params;
  const user = await requireStaff(`/admin/pesanan/${code}`, 'orders:view_all');
  if (!ORDER_CODE.test(code)) notFound();
  const order = await getOrderDetail(code);
  if (!order) notFound();

  return (
    <div className="max-w-5xl">
      <Link href="/admin/pesanan" className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-brand-700)]">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Semua pesanan
      </Link>
      <div className="mb-1 flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-xl font-bold sm:text-2xl">{order.code}</h1>
        <StatusBadge status={order.status} fulfillment={order.fulfillment} />
        {order.needsRefund && <Badge tone="red">Perlu pengembalian dana</Badge>}
      </div>
      <p className="mb-5 text-sm text-[var(--color-text-muted)]">
        {order.buyerName} · {formatPhone(order.buyerPhone)} · dibuat {formatDateTime(order.createdAt)}
      </p>

      {order.status === 'rejected' && order.rejectedReason && (
        <Alert tone="error" className="mb-4">
          Ditolak: {order.rejectedReason}
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <StaffOrderActions
            code={order.code}
            status={order.status}
            fulfillment={order.fulfillment}
            needsRefund={order.needsRefund}
            isOwnOrder={order.userId === user.id}
            hasPendingPayment={order.payments.some((p) => p.status === 'pending' && p.provider === 'midtrans')}
            defaultCourier={order.courier}
            allowed={{
              validate: can(user.role, 'orders:validate'),
              ship: can(user.role, 'orders:ship'),
              complete: can(user.role, 'orders:complete'),
            }}
          />
          <OrderItems order={order} />
          <OrderTimeline order={order} showActors />
        </div>
        <div className="space-y-4">
          <OrderDelivery order={order} />
          <Card className="p-4 text-sm sm:p-5">
            <h2 className="mb-2 font-semibold">Pembayaran</h2>
            {order.payments.length === 0 ? (
              <p className="text-[var(--color-text-muted)]">Pembeli belum membuka pembayaran.</p>
            ) : (
              <ul className="space-y-2.5">
                {order.payments.map((p) => (
                  <li key={p.id} className="rounded-lg bg-[var(--color-surface)] p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs">{p.providerRef}</span>
                      <Badge tone={PAYMENT_STATUS[p.status]?.tone ?? 'gray'}>{PAYMENT_STATUS[p.status]?.label ?? p.status}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                      {formatRupiah(p.amount)}
                      {p.method && ` · ${PAYMENT_METHOD_LABELS[p.method] ?? p.method}`}
                      {p.paidAt && ` · ${formatDateTime(p.paidAt)}`}
                      {p.provider === 'simulation' && ' · simulasi'}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
