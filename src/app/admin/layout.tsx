import { LogOut } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type React from 'react';

import { logoutAction } from '@/app/actions/auth';
import { AdminNav, type NavItem } from '@/components/admin/admin-nav';
import { can, ROLE_LABELS } from '@/lib/auth/roles';
import { requireStaff } from '@/lib/auth/session';
import { countOrdersByStatus } from '@/lib/orders/queries';
import { paymentMode } from '@/lib/payments/service';
import { getSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>): Promise<React.JSX.Element> {
  const user = await requireStaff('/admin');
  const [settings, counts] = await Promise.all([getSettings(), countOrdersByStatus()]);

  const items: NavItem[] = [{ href: '/admin', label: 'Ringkasan', icon: 'dashboard' }];
  if (can(user.role, 'orders:view_all')) {
    const waiting = can(user.role, 'orders:validate') ? counts.paid : can(user.role, 'orders:ship') ? counts.processing : 0;
    items.push({ href: '/admin/pesanan', label: 'Pesanan', icon: 'orders', badge: waiting });
  }
  if (can(user.role, 'products:manage')) items.push({ href: '/admin/produk', label: 'Produk & stok', icon: 'products' });
  if (can(user.role, 'deposits:manage')) items.push({ href: '/admin/setoran', label: 'Setoran petani', icon: 'deposits' });
  if (can(user.role, 'farmers:manage')) items.push({ href: '/admin/petani', label: 'Petani', icon: 'farmers' });
  if (can(user.role, 'reports:view')) items.push({ href: '/admin/laporan', label: 'Laporan', icon: 'reports' });
  if (can(user.role, 'users:manage')) items.push({ href: '/admin/pengguna', label: 'Pengguna', icon: 'users' });
  if (can(user.role, 'settings:manage')) items.push({ href: '/admin/pengaturan', label: 'Pengaturan', icon: 'settings' });
  items.push({ href: '/admin/hubungkan', label: 'Hubungkan HP', icon: 'connect' });

  const mode = paymentMode();

  return (
    <div className="min-h-screen bg-[var(--color-surface)]">
      {mode !== 'midtrans' && (
        <div className="bg-[var(--color-amber-100)] px-4 py-2 text-center text-xs font-medium text-[#92400e]">
          {mode === 'simulation'
            ? 'Mode simulasi pembayaran aktif: pesanan bisa ditandai lunas tanpa uang masuk. Isi kunci Midtrans sebelum toko dipakai sungguhan.'
            : 'Pembayaran online belum aktif. Isi kunci Midtrans di file konfigurasi.'}
        </div>
      )}
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-5 sm:px-6 lg:flex-row lg:py-8">
        <aside className="lg:sticky lg:top-8 lg:h-fit lg:w-60 lg:flex-shrink-0">
          <div className="mb-4 flex items-center justify-between gap-3 lg:mb-6 lg:block">
            <Link href="/admin" className="flex items-center gap-2.5">
              <Image src="/coopera-logo.png" alt="" width={34} height={34} className="h-[34px] w-[34px] rounded-lg" priority />
              <span className="min-w-0">
                <span className="block truncate font-display text-lg leading-tight">{settings.storeName}</span>
                <span className="block text-xs text-[var(--color-text-muted)]">Panel koperasi</span>
              </span>
            </Link>
            <div className="flex items-center gap-2 lg:mt-5 lg:rounded-xl lg:border lg:border-[var(--color-border)] lg:bg-[var(--color-surface-card)] lg:p-3">
              <div className="hidden min-w-0 flex-1 lg:block">
                <p className="truncate text-sm font-semibold">{user.name}</p>
                <p className="text-xs text-[var(--color-text-muted)]">{ROLE_LABELS[user.role]}</p>
              </div>
              <form action={logoutAction}>
                <button
                  type="submit"
                  aria-label="Keluar"
                  title="Keluar"
                  className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-danger-100)] hover:text-[var(--color-danger-400)]"
                >
                  <LogOut className="h-4 w-4" aria-hidden />
                </button>
              </form>
            </div>
          </div>
          <AdminNav items={items} />
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
