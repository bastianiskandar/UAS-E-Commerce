import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type React from 'react';

import { ConfirmReceived, PaymentPanel } from '@/components/orders/buyer-actions';
import { OrderDelivery, OrderItems, OrderProgress, OrderTimeline } from '@/components/orders/order-parts';
import { RajaOngkirTracking } from '@/components/orders/rajaongkir-tracking';
import { CheckoutSteps } from '@/components/shop/checkout-steps';
import { Badge, Card, StatusBadge } from '@/components/ui/display';
import { Alert } from '@/components/ui/form';
import { ORDER_CODE } from '@/lib/actions';
import { requireUser } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
import { getOrderDetail, housekeeping } from '@/lib/orders/queries';
import { PAYMENT_METHOD_LABELS } from '@/lib/orders/status';
import { paymentMode } from '@/lib/payments/service';
import { channelFromRaw } from '@/lib/payments/channels';

type Props = { params: Promise<{ code: string }>; searchParams: Promise<{ baru?: string; bayar?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Pesanan ${(await params).code}` };
}

export default async function OrderPage({ params, searchParams }: Props): Promise<React.JSX.Element> {
  const { code } = await params;
  const { baru, bayar } = await searchParams;
  const user = await requireUser(`/pesanan/${code}`);
  if (!ORDER_CODE.test(code)) notFound();
  await housekeeping();
  const order = await getOrderDetail(code);
  // Someone else's order looks exactly like a missing one.
  if (!order || order.userId !== user.id) notFound();

  const paid = order.payments.find((p) => p.status === 'paid' || p.status === 'refunded');
  const pendingPayment = order.payments.find((p) => p.provider === 'midtrans' && p.status === 'pending' && p.snapToken);

  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/pesanan" className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-brand-700)]">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Semua pesanan
      </Link>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-xl font-bold sm:text-2xl">{order.code}</h1>
        <StatusBadge status={order.status} fulfillment={order.fulfillment} />
        {order.needsRefund && <Badge tone="red">Menunggu pengembalian dana</Badge>}
      </div>
      <p className="-mt-3 mb-5 text-sm text-[var(--color-text-muted)]">Dibuat {formatDateTime(order.createdAt)}</p>

      {order.status === 'pending_payment' && <CheckoutSteps current={3} />}

      {baru && order.status === 'pending_payment' && (
        <Alert tone="success" className="mb-4">
          Pesanan berhasil dibuat. Silakan selesaikan pembayaran.
        </Alert>
      )}

      <div className="space-y-4">
        {order.status !== 'cancelled' && order.status !== 'expired' && order.status !== 'rejected' && (
          <Card className="p-4 sm:p-5">
            <OrderProgress order={order} />
          </Card>
        )}

        {order.status === 'pending_payment' && (
          <PaymentPanel code={order.code} expiresAt={order.expiresAt.toISOString()} mode={paymentMode()} returning={bayar === 'selesai'} lockedChannel={pendingPayment ? channelFromRaw(pendingPayment.raw) : null} />
        )}
        {order.status === 'paid' && (
          <Alert tone="info">Pembayaran diterima. Petugas validator sedang memeriksa pesanan Anda sebelum dikemas.</Alert>
        )}
        {order.status === 'processing' && <Alert tone="info">Pesanan sudah divalidasi dan sedang disiapkan di gudang koperasi.</Alert>}
        {order.status === 'shipped' && <ConfirmReceived code={order.code} pickup={order.fulfillment === 'pickup'} />}
        {order.status === 'completed' && <Alert tone="success">Pesanan selesai. Terima kasih sudah berbelanja di koperasi.</Alert>}
        {order.status === 'expired' && <Alert tone="warning">Batas waktu pembayaran habis dan stok sudah dikembalikan. Silakan buat pesanan baru.</Alert>}
        {order.status === 'cancelled' && <Alert tone="warning">Pesanan ini dibatalkan.</Alert>}
        {order.status === 'rejected' && (
          <Alert tone="error">
            <p className="font-semibold">Pesanan ditolak validator</p>
            {order.rejectedReason && <p className="mt-0.5">Alasan: {order.rejectedReason}</p>}
            <p className="mt-0.5">
              {order.needsRefund ? 'Dana Anda akan dikembalikan oleh koperasi.' : 'Dana sudah dikembalikan.'}
            </p>
          </Alert>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <OrderItems order={order} />
          <div className="space-y-4">
            <OrderDelivery order={order} />
            {paid && (
              <Card className="space-y-1 p-4 text-sm sm:p-5">
                <h2 className="font-semibold">Pembayaran</h2>
                <p>
                  <span className="text-[var(--color-text-muted)]">Metode: </span>
                  {paid.method ? PAYMENT_METHOD_LABELS[paid.method] ?? paid.method : '-'}
                </p>
                <p>
                  <span className="text-[var(--color-text-muted)]">Dibayar: </span>
                  {formatDateTime(paid.paidAt)}
                </p>
              </Card>
            )}
          </div>
        </div>
        {order.fulfillment === 'delivery' &&
          order.trackingNumber &&
          ['shipped', 'completed'].includes(order.status) && (
            <RajaOngkirTracking
              orderCode={order.code}
              trackingNumber={order.trackingNumber}
              enabled={Boolean(process.env.RAJAONGKIR_API_KEY?.trim())}
            />
          )}
        <OrderTimeline order={order} />
      </div>
    </div>
  );
}
