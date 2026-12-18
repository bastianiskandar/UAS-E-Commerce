import { LayoutDashboard, LogOut, Receipt, Search, ShoppingCart, Sprout, User } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { logoutAction } from '@/app/actions/auth';
import { ShopNavigation } from '@/components/shop/shop-navigation';
import { buttonClass } from '@/components/ui/button';
import { isStaff, ROLE_LABELS } from '@/lib/auth/roles';
import type { CurrentUser } from '@/lib/auth/session';

export function SiteHeader({ storeName, user, cartItems }: { storeName: string; user: CurrentUser | null; cartItems: number }): ReactNode {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[rgba(250,250,248,0.88)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 sm:gap-3 sm:px-6">
        <Link href="/" aria-label="Coopera, kembali ke beranda" className="flex min-w-0 items-center gap-2.5">
          <Image src="/coopera-logo.png" alt="" width={38} height={38} className="h-[38px] w-[38px] rounded-xl object-contain" priority />
          <span className="min-w-0">
            <span className="block font-display text-2xl leading-none tracking-tight text-[var(--color-brand-900)]">Coopera</span>
            <span className="hidden max-w-36 truncate text-[11px] leading-tight text-[var(--color-text-muted)] sm:block">{storeName}</span>
          </span>
        </Link>

        <ShopNavigation signedIn={Boolean(user)} staff={Boolean(user && isStaff(user.role))} farmer={user?.role === 'farmer'} />

        <form action="/produk" role="search" className="relative ml-auto hidden w-48 lg:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" aria-hidden />
          <input
            type="search"
            name="q"
            aria-label="Cari produk"
            placeholder="Cari produk…"
            className="h-9 w-full rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] pl-9 pr-3 text-sm outline-none transition focus:border-[var(--color-brand-600)] focus:ring-2 focus:ring-[var(--color-brand-100)]"
          />
        </form>

        <div className="ml-auto flex items-center gap-1.5 lg:ml-0">
          {user ? (
            <>
              <Link href="/keranjang" aria-label={`Keranjang, ${cartItems} produk`} className={buttonClass('ghost', 'sm', 'relative px-2.5')}>
                <ShoppingCart className="h-5 w-5" aria-hidden />
                {cartItems > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--color-brand-600)] px-1 text-[11px] font-bold text-white">
                    {cartItems > 99 ? '99+' : cartItems}
                  </span>
                )}
              </Link>
              <AccountMenu user={user} />
            </>
          ) : (
            <>
              <Link href="/masuk" className={buttonClass('ghost', 'sm')}>
                Masuk
              </Link>
              <Link href="/daftar" className={buttonClass('primary', 'sm')}>
                Daftar
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function AccountMenu({ user }: { user: CurrentUser }): ReactNode {
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
  const item = 'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-brand-50)] cursor-pointer';
  return (
    // <details> keeps the menu usable without JavaScript.
    <details className="group relative">
      <summary
        className="flex cursor-pointer list-none items-center gap-2 rounded-full p-0.5 pr-1 hover:bg-[var(--color-brand-50)] [&::-webkit-details-marker]:hidden"
        aria-label="Menu akun"
      >
        <span className="grid h-9 w-9 place-items-center rounded-full bg-[var(--color-brand-100)] text-sm font-semibold text-[var(--color-brand-800)]">
          {initials}
        </span>
      </summary>
      <div className="absolute right-0 top-12 z-40 w-60 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-1.5 shadow-[0_12px_32px_-12px_rgba(0,0,0,0.25)]">
        <div className="px-3 py-2">
          <p className="truncate text-sm font-semibold">{user.name}</p>
          <p className="text-xs text-[var(--color-text-muted)]">{ROLE_LABELS[user.role]}</p>
        </div>
        <div className="my-1 h-px bg-[var(--color-border)]" />
        {isStaff(user.role) && (
          <Link href="/admin" className={item}>
            <LayoutDashboard className="h-4 w-4" aria-hidden />
            Dashboard koperasi
          </Link>
        )}
        {user.role === 'farmer' && (
          <Link href="/petani" className={item}>
            <Sprout className="h-4 w-4" aria-hidden />
            Setoran saya
          </Link>
        )}
        <Link href="/pesanan" className={item}>
          <Receipt className="h-4 w-4" aria-hidden />
          Pesanan saya
        </Link>
        <Link href="/akun" className={item}>
          <User className="h-4 w-4" aria-hidden />
          Akun
        </Link>
        <div className="my-1 h-px bg-[var(--color-border)]" />
        <form action={logoutAction}>
          <button type="submit" className={`${item} text-[var(--color-danger-400)] hover:bg-[var(--color-danger-100)]`}>
            <LogOut className="h-4 w-4" aria-hidden />
            Keluar
          </button>
        </form>
      </div>
    </details>
  );
}
