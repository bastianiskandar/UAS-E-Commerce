import { MapPin, Phone, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import type { StoreSettings } from '@/lib/settings';

export function SiteFooter({ settings }: { settings: StoreSettings }): ReactNode {
  return (
    <footer className="mt-16 border-t border-[var(--color-border)] bg-[var(--color-surface-card)]">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-3">
        <div>
          <p className="font-display text-xl">{settings.storeName}</p>
          <p className="mt-2 text-sm text-[var(--color-text-secondary)]">{settings.storeTagline}</p>
        </div>
        <div className="space-y-2 text-sm text-[var(--color-text-secondary)]">
          {settings.storeAddress && (
            <p className="flex gap-2">
              <MapPin className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--color-brand-600)]" aria-hidden />
              {settings.storeAddress}
            </p>
          )}
          {settings.storePhone && (
            <p className="flex gap-2">
              <Phone className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--color-brand-600)]" aria-hidden />
              {settings.storePhone}
            </p>
          )}
        </div>
        <div className="space-y-2 text-sm">
          <Link href="/produk" className="block text-[var(--color-text-secondary)] hover:text-[var(--color-brand-700)]">
            Semua produk
          </Link>
          <Link href="/pesanan" className="block text-[var(--color-text-secondary)] hover:text-[var(--color-brand-700)]">
            Lacak pesanan
          </Link>
          <p className="flex items-center gap-2 pt-2 text-xs text-[var(--color-text-muted)]">
            <ShieldCheck className="h-4 w-4 text-[var(--color-brand-600)]" aria-hidden />
            Pembayaran diproses aman oleh Midtrans
          </p>
        </div>
      </div>
      <p className="border-t border-[var(--color-border)] py-4 text-center text-xs text-[var(--color-text-muted)]">
        © {new Date().getFullYear()} {settings.storeName} · Didukung Coopera
      </p>
    </footer>
  );
}
