'use client';

import { CircleCheck, ClipboardCheck, LoaderCircle, RefreshCw, Truck, XCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useState, useTransition, type ReactNode } from 'react';

import { completeOrderAction, markRefundedAction, rejectOrderAction, shipOrderAction, validateOrderAction } from '@/app/actions/admin';
import { syncPaymentAction } from '@/app/actions/shop';
import { buttonClass } from '@/components/ui/button';
import { Alert, SubmitButton, TextArea, TextInput } from '@/components/ui/form';
import type { ActionResult } from '@/lib/validation';

interface Props {
  code: string;
  status: string;
  fulfillment: 'pickup' | 'delivery';
  needsRefund: boolean;
  isOwnOrder: boolean;
  hasPendingPayment: boolean;
  defaultCourier?: string | null;
  allowed: { validate: boolean; ship: boolean; complete: boolean };
}

function useRefreshOnSuccess(state: ActionResult | null): void {
  const router = useRouter();
  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);
}

export function StaffOrderActions(p: Props): ReactNode {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [showReject, setShowReject] = useState(false);

  const [rejectState, rejectAction] = useActionState<ActionResult | null, FormData>(rejectOrderAction, null);
  const [shipState, shipAction] = useActionState<ActionResult | null, FormData>(shipOrderAction, null);
  const [refundState, refundAction] = useActionState<ActionResult | null, FormData>(markRefundedAction, null);
  useRefreshOnSuccess(rejectState);
  useRefreshOnSuccess(shipState);
  useRefreshOnSuccess(refundState);

  const run = (fn: () => Promise<ActionResult>, confirmText?: string): void => {
    if (confirmText && !window.confirm(confirmText)) return;
    setError(null);
    start(async () => {
      const res = await fn();
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  };

  const blocks: ReactNode[] = [];

  if (p.status === 'pending_payment' && p.hasPendingPayment) {
    blocks.push(
      <section key="sync" className="space-y-2">
        <p className="text-sm text-[var(--color-text-secondary)]">Pembeli sudah membuka pembayaran. Cek ke Midtrans bila pembeli mengaku sudah membayar.</p>
        <button type="button" disabled={pending} onClick={() => run(() => syncPaymentAction(p.code))} className={buttonClass('outline')}>
          <RefreshCw className="h-4 w-4" aria-hidden />
          Cek status pembayaran
        </button>
      </section>,
    );
  }

  if (p.status === 'paid' && p.allowed.validate) {
    blocks.push(
      <section key="validate" className="space-y-3">
        <div>
          <p className="font-semibold">Validasi pesanan</p>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Periksa ketersediaan dan kualitas barang di gudang. Setelah divalidasi, petugas gudang bisa mengemas dan mengirim.
          </p>
        </div>
        {p.isOwnOrder ? (
          <Alert tone="warning">Ini pesanan Anda sendiri. Validasi harus dilakukan petugas lain.</Alert>
        ) : p.needsRefund ? (
          <Alert tone="warning">Stok untuk pesanan ini tidak tersedia. Tolak pesanan, lalu kembalikan dana pembeli.</Alert>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => validateOrderAction(p.code), 'Validasi pesanan ini? Pastikan barang tersedia dan layak kirim.')}
              className={buttonClass('primary')}
            >
              {pending ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : <ClipboardCheck className="h-4 w-4" aria-hidden />}
              Validasi pesanan
            </button>
            <button type="button" onClick={() => setShowReject((s) => !s)} className={buttonClass('outline', 'md', 'text-[var(--color-danger-400)]')}>
              <XCircle className="h-4 w-4" aria-hidden />
              Tolak
            </button>
          </div>
        )}
        {(showReject || p.needsRefund) && (
          <form action={rejectAction} className="space-y-3 rounded-xl border border-[#fecaca] bg-[var(--color-danger-100)]/40 p-4">
            <input type="hidden" name="code" value={p.code} />
            <TextArea
              name="reason"
              label="Alasan penolakan (dilihat pembeli)"
              placeholder="Misalnya: stok cabai rusak terkena hujan"
              required
              error={rejectState && !rejectState.ok ? rejectState.fieldErrors?.reason : undefined}
            />
            {rejectState && !rejectState.ok && !rejectState.fieldErrors?.reason && <Alert tone="error">{rejectState.error}</Alert>}
            <SubmitButton variant="danger" pendingText="Menolak…">
              Tolak pesanan
            </SubmitButton>
            <p className="text-xs text-[var(--color-text-secondary)]">Stok dikembalikan, dan pesanan ditandai perlu pengembalian dana.</p>
          </form>
        )}
      </section>,
    );
  }

  if (p.status === 'processing' && p.allowed.ship) {
    blocks.push(
      <form key="ship" action={shipAction} className="space-y-3">
        <input type="hidden" name="code" value={p.code} />
        <div>
          <p className="font-semibold">{p.fulfillment === 'delivery' ? 'Kirim pesanan' : 'Siapkan untuk diambil'}</p>
          <p className="text-sm text-[var(--color-text-secondary)]">
            {p.fulfillment === 'delivery' ? 'Isi kurir atau nama pengantar setelah barang berangkat.' : 'Tandai setelah barang dikemas dan siap diambil pembeli.'}
          </p>
        </div>
        {p.fulfillment === 'delivery' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput name="courier" label="Kurir / pengantar" defaultValue={p.defaultCourier ?? ''} placeholder="Kurir Koperasi, JNE, …" required error={shipState && !shipState.ok ? shipState.fieldErrors?.courier : undefined} />
            <TextInput name="trackingNumber" label="No. resi (opsional)" />
          </div>
        )}
        {p.fulfillment === 'pickup' && (
          <>
            <input type="hidden" name="courier" value="" />
            <input type="hidden" name="trackingNumber" value="" />
          </>
        )}
        {shipState && !shipState.ok && <Alert tone="error">{shipState.error}</Alert>}
        <SubmitButton pendingText="Menyimpan…">
          <Truck className="h-4 w-4" aria-hidden />
          {p.fulfillment === 'delivery' ? 'Tandai dikirim' : 'Tandai siap diambil'}
        </SubmitButton>
      </form>,
    );
  }

  if (p.status === 'shipped' && p.allowed.complete) {
    blocks.push(
      <DeliveryValidation key="complete" code={p.code} pickup={p.fulfillment === 'pickup'} pending={pending} onRun={run} />,
    );
  }

  if (p.needsRefund && p.status !== 'paid' && p.allowed.validate) {
    blocks.push(
      <form key="refund" action={refundAction} className="space-y-3">
        <input type="hidden" name="code" value={p.code} />
        <div>
          <p className="font-semibold">Catat pengembalian dana</p>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Kembalikan dana lewat dashboard Midtrans (menu Transactions, Refund) atau transfer manual, lalu catat di sini.
          </p>
        </div>
        <TextInput name="note" label="Keterangan" placeholder="Refund via Midtrans 20 Nov, ref 1234" required error={refundState && !refundState.ok ? refundState.fieldErrors?.note : undefined} />
        {refundState && !refundState.ok && !refundState.fieldErrors?.note && <Alert tone="error">{refundState.error}</Alert>}
        <SubmitButton variant="outline" pendingText="Menyimpan…">
          Dana sudah dikembalikan
        </SubmitButton>
      </form>,
    );
  }

  if (!blocks.length) return null;
  return (
    <div className="space-y-5 rounded-2xl border-2 border-[var(--color-brand-100)] bg-[var(--color-surface-card)] p-5">
      {error && <Alert tone="error">{error}</Alert>}
      {blocks}
    </div>
  );
}

function DeliveryValidation({
  code,
  pickup,
  pending,
  onRun,
}: {
  code: string;
  pickup: boolean;
  pending: boolean;
  onRun: (fn: () => Promise<ActionResult>, confirmText?: string) => void;
}): ReactNode {
  const [note, setNote] = useState('');
  return (
    <section className="space-y-3">
      <div>
        <p className="font-semibold">Validasi pengiriman</p>
        <p className="text-sm text-[var(--color-text-secondary)]">
          Pembeli biasanya mengonfirmasi sendiri. Validasi di sini bila barang terbukti sudah {pickup ? 'diambil' : 'diterima'} (misalnya ada foto bukti dari pengantar).
        </p>
      </div>
      <TextInput name="deliveryNote" label="Bukti / keterangan" placeholder="Diterima Bu Rina pukul 14.10, ada foto" value={note} onChange={(e) => setNote(e.target.value)} />
      <button
        type="button"
        disabled={pending || note.trim().length < 5}
        onClick={() => onRun(() => completeOrderAction(code, note), 'Tandai pesanan ini selesai?')}
        className={buttonClass('primary')}
      >
        <CircleCheck className="h-4 w-4" aria-hidden />
        Validasi: barang sudah {pickup ? 'diambil' : 'diterima'}
      </button>
    </section>
  );
}
