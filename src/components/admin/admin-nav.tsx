'use client';

import {
  ChartColumn,
  LayoutDashboard,
  Package,
  Receipt,
  Settings,
  Smartphone,
  Sprout,
  Store,
  UserCog,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

const ICONS = {
  dashboard: LayoutDashboard,
  orders: Receipt,
  products: Package,
  deposits: Sprout,
  farmers: Users,
  reports: ChartColumn,
  users: UserCog,
  settings: Settings,
  connect: Smartphone,
} as const;

export interface NavItem {
  href: string;
  label: string;
  icon: keyof typeof ICONS;
  badge?: number;
}

export function AdminNav({ items }: { items: NavItem[] }): ReactNode {
  const pathname = usePathname();
  const isActive = (href: string): boolean => (href === '/admin' ? pathname === '/admin' : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <nav aria-label="Menu koperasi" className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex flex-shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors',
              active
                ? 'bg-[var(--color-brand-600)] text-white'
                : 'text-[var(--color-text-secondary)] hover:bg-[var(--color-brand-50)] hover:text-[var(--color-brand-800)]',
            )}
          >
            <Icon className="h-4 w-4" aria-hidden />
            <span>{item.label}</span>
            {item.badge ? (
              <span
                className={cn(
                  'ml-auto grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold',
                  active ? 'bg-white text-[var(--color-brand-700)]' : 'bg-[var(--color-amber-100)] text-[#92400e]',
                )}
              >
                {item.badge}
              </span>
            ) : null}
          </Link>
        );
      })}
      <Link
        href="/"
        className="flex flex-shrink-0 items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-brand-50)] lg:mt-4"
      >
        <Store className="h-4 w-4" aria-hidden />
        Lihat toko
      </Link>
    </nav>
  );
}
