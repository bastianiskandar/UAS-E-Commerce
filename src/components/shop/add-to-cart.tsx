'use client';

import { CircleCheck, LoaderCircle, Minus, Plus, ShoppingCart } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition, type ReactNode } from 'react';

import { addToCartAction } from '@/app/actions/shop';
import { buttonClass } from '@/components/ui/button';
import { Alert } from '@/components/ui/form';

export function QuantityStepper({
  value,
  min,
  max,
  onChange,
  disabled,
  label,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  label: string;
}): ReactNode {
  const clamp = (n: number): number => Math.min(max, Math.max(min, Number.isFinite(n) ? Math.round(n) : min));
  const btn =
    'grid h-10 w-10 place-items-center text-[var(--color-text-secondary)] hover:bg-[var(--color-brand-50)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed';
  return (
    <div className="inline-flex items-center overflow-hidden rounded-xl border border-[var(--color-border-strong)] bg-[var(--color-surface-card)]">
      <button type="button" className={btn} onClick={() => onChange(clamp(value - 1))} disabled={disabled || value <= min} aria-label="Kurangi">
        <Minus className="h-4 w-4" aria-hidden />
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-label={label}
        className="h-10 w-14 border-x border-[var(--color-border)] bg-transparent text-center text-[15px] font-semibold outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        value={value}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
      />
      <button type="button" className={btn} onClick={() => onChange(clamp(value + 1))} disabled={disabled || value >= max} aria-label="Tambah">
        <Plus className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}

export function AddToCart({
  productId,
  unit,
  stock,
  minOrder,
  signedIn,
  loginHref,
}: {
  productId: string;
  unit: string;
  stock: number;
  minOrder: number;
  signedIn: boolean;
  loginHref: string;
}): ReactNode {
  const router = useRouter();
  const [qty, setQty] = useState(minOrder);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [pending, start] = useTransition();

  if (stock < minOrder) {
    return <Alert tone="warning">Stok sedang habis. Coba lagi setelah petani menyetor hasil panen berikutnya.</Alert>;
  }
  if (!signedIn) {
    return (
      <div className="space-y-2">
        <Link href={loginHref} className={buttonClass('primary', 'lg', 'w-full sm:w-auto')}>
          <ShoppingCart className="h-5 w-5" aria-hidden />
          Masuk untuk membeli
        </Link>
        <p className="text-sm text-[var(--color-text-muted)]">
          Belum punya akun? <Link href="/daftar" className="font-semibold text-[var(--color-brand-700)] hover:underline">Daftar gratis</Link> dulu sebelum memesan.
        </p>
      </div>
    );
  }

  const add = (): void => {
    setMessage(null);
    start(async () => {
      const res = await addToCartAction(productId, qty);
      if (res.ok) {
        setMessage({ tone: 'success', text: `${qty} ${unit} masuk ke keranjang.` });
        router.refresh();
      } else {
        setMessage({ tone: 'error', text: res.error });
      }
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <QuantityStepper value={qty} min={minOrder} max={stock} onChange={setQty} disabled={pending} label={`Jumlah (${unit})`} />
        <span className="text-sm text-[var(--color-text-muted)]">{unit}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={add} disabled={pending} className={buttonClass('primary', 'lg')}>
          {pending ? <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden /> : <ShoppingCart className="h-5 w-5" aria-hidden />}
          Masukkan keranjang
        </button>
        {message?.tone === 'success' && (
          <Link href="/keranjang" className={buttonClass('outline', 'lg')}>
            Lihat keranjang
          </Link>
        )}
      </div>
      {message && (
        <p className={`flex items-center gap-1.5 text-sm font-medium ${message.tone === 'success' ? 'text-[#166534]' : 'text-[var(--color-danger-400)]'}`}>
          {message.tone === 'success' && <CircleCheck className="h-4 w-4" aria-hidden />}
          {message.text}
        </p>
      )}
    </div>
  );
}
