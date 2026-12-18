'use client';

import { CircleCheck, CreditCard, Landmark, LayoutGrid, LoaderCircle, QrCode, RefreshCw, Wallet, XCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition, type ReactNode } from 'react';

import {
  cancelOrderAction,
  confirmReceivedAction,
  simulatePaymentAction,
  startPaymentAction,
  syncPaymentAction,
} from '@/app/actions/shop';
import { buttonClass } from '@/components/ui/button';
import { Alert } from '@/components/ui/form';
import type { PaymentChannel } from '@/lib/payments/channels';

const PAYMENT_OPTIONS = [
  { value: 'qris', label: 'QRIS', detail: 'Pindai kode QR', icon: QrCode },
  { value: 'bank', label: 'Transfer bank', detail: 'Virtual account', icon: Landmark },
  { value: 'ewallet', label: 'E-wallet', detail: 'GoPay, ShopeePay, dan lainnya', icon: Wallet },
  { value: 'all', label: 'Semua metode', detail: 'Pilih di halaman Midtrans', icon: LayoutGrid },
] as const;

interface SnapCallbacks {
  onSuccess?: () => void;
  onPending?: () => void;
  onError?: () => void;
  onClose?: () => void;
}
declare global {
  interface Window {
    snap?: { pay: (token: string, callbacks: SnapCallbacks) => void };
  }
}

function loadSnap(src: string, clientKey: string): Promise<void> {
  if (window.snap) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.dataset.clientKey = clientKey;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('snap.js gagal dimuat'));
    document.head.appendChild(script);
  });
}

function useCountdown(until: string): string {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const ms = new Date(until).getTime() - now;
  if (ms <= 0) return 'habis';
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h} jam ${m} menit` : `${m} menit`;
}

/** Pay / cancel panel for an unpaid order. */
export function PaymentPanel({
  code,
  expiresAt,
  mode,
  returning,
  lockedChannel,
}: {
  code: string;
  expiresAt: string;
  mode: 'midtrans' | 'simulation' | 'disabled';
  returning: boolean;
  lockedChannel: PaymentChannel | null;
}): ReactNode {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [channel, setChannel] = useState<PaymentChannel>(lockedChannel ?? 'qris');
  const [locked, setLocked] = useState(lockedChannel !== null);
  const [pending, start] = useTransition();
  const left = useCountdown(expiresAt);
  const synced = useRef(false);

  const sync = (quiet = false): void => {
    start(async () => {
      const res = await syncPaymentAction(code);
      if (!res.ok && !quiet) setError(res.error);
      else if (!quiet) setInfo('Status pembayaran sudah diperbarui.');
      router.refresh();
    });
  };

  // Coming back from Midtrans: confirm the payment straight away.
  useEffect(() => {
    if (returning && mode === 'midtrans' && !synced.current) {
      synced.current = true;
      sync(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returning, mode]);

  const pay = (): void => {
    setError(null);
    setInfo(null);
    start(async () => {
      const res = await startPaymentAction(code, channel);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (res.data.mode === 'simulation') {
        const sim = await simulatePaymentAction(code);
        if (!sim.ok) setError(sim.error);
        router.refresh();
        return;
      }
      const { token, redirectUrl, clientKey, snapJsUrl } = res.data;
      setChannel(res.data.channel);
      setLocked(true);
      try {
        await loadSnap(snapJsUrl, clientKey);
        const after = (): void => sync(true);
        window.snap!.pay(token, {
          onSuccess: after,
          onPending: () => {
            setInfo('Selesaikan pembayaran sesuai instruksi. Halaman ini akan diperbarui setelah pembayaran diterima.');
            after();
          },
          onError: () => setError('Pembayaran gagal. Silakan periksa status pembayaran atau coba buka kembali.'),
          onClose: after,
        });
      } catch {
        // If the popup script is blocked, use Midtrans' hosted page instead.
        if (redirectUrl) window.location.href = redirectUrl;
        else setError('Halaman pembayaran tidak bisa dibuka. Periksa koneksi internet.');
      }
    });
  };

  const cancel = (): void => {
    if (!window.confirm('Batalkan pesanan ini? Stok akan dikembalikan ke koperasi.')) return;
    start(async () => {
      const res = await cancelOrderAction(code);
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  };

  return (
    <div className="space-y-3 rounded-2xl border border-[#fde68a] bg-[var(--color-amber-100)] p-4 sm:p-5">
      <div>
        <p className="font-semibold text-[#92400e]">Menunggu pembayaran</p>
        <p className="text-sm text-[#92400e]/90">Bayar dalam {left} agar stok tidak dilepas.</p>
      </div>
      {mode === 'simulation' && (
        <Alert tone="info">Mode simulasi: tombol bayar menandai pesanan lunas tanpa transaksi sungguhan. Hanya untuk uji coba.</Alert>
      )}
      {mode === 'disabled' && <Alert tone="warning">Pembayaran online belum diaktifkan oleh koperasi. Silakan hubungi pengurus.</Alert>}
      {mode !== 'disabled' && (
        <fieldset disabled={pending || locked} className="space-y-2">
          <legend className="mb-2 text-sm font-semibold text-[#78350f]">Pilih metode pembayaran</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {PAYMENT_OPTIONS.map(({ value, label, detail, icon: Icon }) => (
              <label key={value} className={`flex items-center gap-3 rounded-xl border p-3 ${channel === value ? 'border-[var(--color-brand-600)] bg-white' : 'border-[#fde68a] bg-white/60'} ${locked ? 'cursor-default' : 'cursor-pointer'}`}>
                <input type="radio" name="paymentChannel" value={value} checked={channel === value} onChange={() => setChannel(value)} className="accent-[var(--color-brand-700)]" />
                <Icon className="h-5 w-5 shrink-0 text-[var(--color-brand-700)]" aria-hidden />
                <span>
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="block text-xs text-[var(--color-text-secondary)]">{detail}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="text-xs text-[#92400e]">
            {locked ? 'Metode sudah dipilih untuk transaksi ini. Buka kembali pembayaran untuk melanjutkan.' : 'Metode yang tersedia mengikuti pengaturan akun Midtrans koperasi.'}
          </p>
        </fieldset>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      {info && <Alert tone="success">{info}</Alert>}
      <div className="flex flex-wrap gap-2">
        {mode !== 'disabled' && (
          <button type="button" onClick={pay} disabled={pending} className={buttonClass('primary', 'lg')}>
            {pending ? <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden /> : <CreditCard className="h-5 w-5" aria-hidden />}
            {mode === 'simulation' ? 'Bayar (simulasi)' : 'Bayar sekarang'}
          </button>
        )}
        {mode === 'midtrans' && (
          <button type="button" onClick={() => sync()} disabled={pending} className={buttonClass('outline', 'lg')}>
            <RefreshCw className="h-4 w-4" aria-hidden />
            Saya sudah bayar
          </button>
        )}
        <button type="button" onClick={cancel} disabled={pending} className={buttonClass('ghost', 'lg', 'text-[var(--color-danger-400)] hover:bg-[var(--color-danger-100)] hover:text-[var(--color-danger-400)]')}>
          <XCircle className="h-4 w-4" aria-hidden />
          Batalkan
        </button>
      </div>
    </div>
  );
}

/** Delivery validation from the buyer's side. */
export function ConfirmReceived({ code, pickup }: { code: string; pickup: boolean }): ReactNode {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const confirm = (): void => {
    if (!window.confirm('Pastikan semua barang sudah Anda terima dengan baik. Lanjutkan?')) return;
    start(async () => {
      const res = await confirmReceivedAction(code);
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  };
  return (
    <div className="space-y-3 rounded-2xl border border-[var(--color-brand-100)] bg-[var(--color-brand-50)] p-4 sm:p-5">
      <div>
        <p className="font-semibold text-[var(--color-brand-900)]">{pickup ? 'Pesanan siap diambil' : 'Pesanan sedang dikirim'}</p>
        <p className="text-sm text-[var(--color-brand-800)]">
          {pickup ? 'Ambil di gudang koperasi, lalu konfirmasi di sini.' : 'Konfirmasi setelah barang sampai dan sudah Anda periksa.'}
        </p>
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      <button type="button" onClick={confirm} disabled={pending} className={buttonClass('primary', 'lg')}>
        {pending ? <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden /> : <CircleCheck className="h-5 w-5" aria-hidden />}
        Pesanan sudah diterima
      </button>
    </div>
  );
}
