import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

import { Card } from '@/components/ui/display';
import { formatDateTime, formatRupiah } from '@/lib/format';
import type { OrderDetail } from '@/lib/orders/queries';
import { EVENT_LABELS, FULFILLMENT_LABELS, PROGRESS, statusLabel } from '@/lib/orders/status';
import { cn } from '@/lib/utils';
import { formatPhone } from '@/lib/utils/phone';

export function OrderProgress({ order }: { order: OrderDetail }): ReactNode {
  const current = PROGRESS.indexOf(order.status);
  if (current < 0) return null;
  return (
    <ol className="grid grid-cols-5 gap-1" aria-label="Tahapan pesanan">
      {PROGRESS.map((step, i) => {
        const done = i < current || order.status === 'completed';
        const active = i === current && order.status !== 'completed';
        return (
          <li key={step} className="flex flex-col items-center text-center">
            <span
              className={cn(
                'grid h-8 w-8 place-items-center rounded-full border-2 text-xs font-bold',
                done && 'border-[var(--color-brand-600)] bg-[var(--color-brand-600)] text-white',
                active && 'border-[var(--color-brand-600)] bg-[var(--color-brand-50)] text-[var(--color-brand-700)]',
                !done && !active && 'border-[var(--color-border-strong)] text-[var(--color-text-muted)]',
              )}
            >
              {done ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
            </span>
            <span className={cn('mt-1.5 text-[11px] leading-tight sm:text-xs', active ? 'font-semibold text-[var(--color-text-primary)]' : 'text-[var(--color-text-muted)]')}>
              {statusLabel(step, order.fulfillment)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function OrderItems({ order }: { order: OrderDetail }): ReactNode {
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="mb-3 font-semibold">Rincian pesanan</h2>
      <ul className="divide-y divide-[var(--color-border)] text-sm">
        {order.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-3 py-2.5">
            <span>
              <span className="font-medium">{i.productName}</span>
              <span className="block text-[var(--color-text-muted)]">
                {i.quantity} {i.unit} × {formatRupiah(i.unitPrice)}
              </span>
            </span>
            <span className="whitespace-nowrap font-medium">{formatRupiah(i.subtotal)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2 space-y-1.5 border-t border-[var(--color-border)] pt-3 text-sm">
        <div className="flex justify-between">
          <span className="text-[var(--color-text-secondary)]">Subtotal</span>
          <span>{formatRupiah(order.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[var(--color-text-secondary)]">Ongkos kirim</span>
          <span>{order.shippingFee ? formatRupiah(order.shippingFee) : 'Gratis'}</span>
        </div>
        <div className="flex justify-between pt-1 text-base font-bold">
          <span>Total</span>
          <span className="text-[var(--color-brand-800)]">{formatRupiah(order.total)}</span>
        </div>
      </div>
    </Card>
  );
}

export function OrderDelivery({ order }: { order: OrderDetail }): ReactNode {
  return (
    <Card className="space-y-2 p-4 text-sm sm:p-5">
      <h2 className="font-semibold">Pengiriman</h2>
      <p>
        <span className="text-[var(--color-text-muted)]">Cara: </span>
        {FULFILLMENT_LABELS[order.fulfillment]}
      </p>
      <p>
        <span className="text-[var(--color-text-muted)]">Penerima: </span>
        {order.recipientName} · {formatPhone(order.recipientPhone)}
      </p>
      {order.address && (
        <p>
          <span className="text-[var(--color-text-muted)]">Alamat: </span>
          {order.address}
        </p>
      )}
      {order.courier && (
        <p>
          <span className="text-[var(--color-text-muted)]">Kurir: </span>
          {order.courier}
          {order.trackingNumber && <span className="font-mono"> · {order.trackingNumber}</span>}
        </p>
      )}
      {order.notes && (
        <p>
          <span className="text-[var(--color-text-muted)]">Catatan: </span>
          {order.notes}
        </p>
      )}
    </Card>
  );
}

export function OrderTimeline({ order, showActors = false }: { order: OrderDetail; showActors?: boolean }): ReactNode {
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="mb-3 font-semibold">Riwayat</h2>
      <ol className="relative space-y-4 border-l border-[var(--color-border)] pl-5">
        {[...order.events].reverse().map((e) => (
          <li key={e.id} className="relative">
            <span className="absolute -left-[26px] top-1 h-3 w-3 rounded-full border-2 border-[var(--color-surface-card)] bg-[var(--color-brand-600)]" />
            <p className="text-sm font-medium">{EVENT_LABELS[e.action] ?? e.action}</p>
            {e.note && <p className="text-sm text-[var(--color-text-secondary)]">{e.note}</p>}
            <p className="text-xs text-[var(--color-text-muted)]">
              {formatDateTime(e.createdAt)}
              {showActors && e.actorName && ` · ${e.actorName}`}
            </p>
          </li>
        ))}
      </ol>
    </Card>
  );
}
