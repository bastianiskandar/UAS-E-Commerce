'use client';

import { LayoutDashboard, Menu, Package, Receipt, Sprout, Store, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef, type ReactNode } from 'react';

import { buttonClass } from '@/components/ui/button';

export function ShopNavigation({ signedIn, staff, farmer }: { signedIn: boolean; staff: boolean; farmer: boolean }): ReactNode {
  const pathname = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  const links = [
    { href: '/', label: 'Beranda', icon: Store },
    { href: '/produk', label: 'Katalog', icon: Package },
    ...(signedIn ? [{ href: '/pesanan', label: 'Pesanan saya', icon: Receipt }] : []),
  ];
  const active = (href: string): boolean => href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
  const mobileLinks = [
    ...links,
    ...(farmer ? [{ href: '/petani', label: 'Setoran saya', icon: Sprout }] : []),
    ...(staff ? [{ href: '/admin', label: 'Dashboard koperasi', icon: LayoutDashboard }] : []),
    ...(signedIn ? [{ href: '/akun', label: 'Akun', icon: User }] : []),
  ];

  return (
    <>
      <nav aria-label="Menu utama" className="ml-3 hidden items-center gap-1 md:flex">
        {links.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={active(href) ? 'page' : undefined}
            className={buttonClass('ghost', 'sm', active(href) ? 'bg-[var(--color-brand-50)] text-[var(--color-brand-800)]' : undefined)}
          >
            <Icon className="h-4 w-4" aria-hidden />{label}
          </Link>
        ))}
      </nav>
      <details ref={menu} className="relative md:hidden">
        <summary className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-xl text-[var(--color-brand-800)] hover:bg-[var(--color-brand-50)] [&::-webkit-details-marker]:hidden" aria-label="Buka menu navigasi">
          <Menu className="h-5 w-5" aria-hidden />
        </summary>
        <nav aria-label="Menu ponsel" className="absolute left-0 top-12 z-50 w-60 space-y-1 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-2 shadow-xl">
          {mobileLinks.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={active(href) ? 'page' : undefined}
              onClick={() => { if (menu.current) menu.current.open = false; }}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${active(href) ? 'bg-[var(--color-brand-50)] text-[var(--color-brand-800)]' : 'text-[var(--color-text-primary)] hover:bg-[var(--color-surface)]'}`}
            >
              <Icon className="h-4 w-4" aria-hidden />{label}
            </Link>
          ))}
        </nav>
      </details>
    </>
  );
}
