import { eq } from 'drizzle-orm';
import { ArrowRight, Receipt } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type React from 'react';

import { ProfileForm, PasswordForm } from '@/components/shop/account-forms';
import { Badge, Card, EmptyState, PageHeader, StatusBadge } from '@/components/ui/display';
import { ROLE_LABELS } from '@/lib/auth/roles';
import { requireUser } from '@/lib/auth/session';
import { db, schema } from '@/lib/db';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { listOrdersForUser } from '@/lib/orders/queries';
import { formatPhone } from '@/lib/utils/phone';

export const metadata: Metadata = { title: 'Akun' };

export default async function AccountPage(): Promise<React.JSX.Element> {
  const user = await requireUser('/akun');
  const [[row], orders] = await Promise.all([
    db.select({ createdAt: schema.users.createdAt }).from(schema.users).where(eq(schema.users.id, user.id)).limit(1),
    listOrdersForUser(user.id),
  ]);
  const recentOrders = orders.slice(0, 5);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Akun"
        description={
          <>
            {formatPhone(user.phone)} · {ROLE_LABELS[user.role]}
            {row && <> · terdaftar {row.createdAt.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</>}
          </>
        }
      />
      <div className="space-y-6">
        <section aria-labelledby="riwayat-pesanan">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 id="riwayat-pesanan" className="font-display text-xl">Riwayat pesanan</h2>
              <p className="mt-0.5 text-sm text-[var(--color-text-secondary)]">Pesanan terbaru dan statusnya.</p>
            </div>
            <Link href="/pesanan" className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--color-brand-700)] hover:underline">
              Semua pesanan <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <EmptyState icon={<Receipt className="h-5 w-5" />} title="Belum ada pesanan">
              Produk di keranjang belum tercatat sebagai pesanan. Selesaikan checkout sampai nomor pesanan muncul, lalu pesanan akan terlihat di sini.
            </EmptyState>
          ) : (
            <Card className="divide-y divide-[var(--color-border)]">
              {recentOrders.map((order) => (
                <Link key={order.code} href={`/pesanan/${order.code}`} className="flex items-center gap-3 px-4 py-4 transition-colors hover:bg-[var(--color-surface)] sm:px-5">
                  <span className="grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl bg-[var(--color-brand-50)] text-[var(--color-brand-700)]">
                    <Receipt className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold">{order.code}</span>
                      <StatusBadge status={order.status} fulfillment={order.fulfillment} />
                      {order.needsRefund && <Badge tone="red">Pengembalian dana</Badge>}
                    </span>
                    <span className="mt-1 block text-xs text-[var(--color-text-muted)]">
                      {formatDateTime(order.createdAt)} · {order.itemCount} produk
                    </span>
                  </span>
                  <span className="whitespace-nowrap text-sm font-semibold">{formatRupiah(order.total)}</span>
                </Link>
              ))}
            </Card>
          )}
        </section>

        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 font-semibold">Profil dan alamat</h2>
          <ProfileForm
            defaults={{
              name: user.name,
              email: user.email ?? '',
              address: user.address ?? '',
              city: user.city ?? '',
              postalCode: user.postalCode ?? '',
            }}
          />
        </Card>
        <Card className="p-5 sm:p-6">
          <h2 className="mb-1 font-semibold">Password</h2>
          <p className="mb-4 text-sm text-[var(--color-text-secondary)]">Nomor HP dipakai untuk masuk dan tidak bisa diganti dari sini. Hubungi pengurus bila perlu.</p>
          <PasswordForm />
        </Card>
      </div>
    </div>
  );
}
