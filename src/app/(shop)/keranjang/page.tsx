import { ShoppingCart } from 'lucide-react';
import type { Metadata } from 'next';
import type React from 'react';

import { CartLine } from '@/components/shop/cart-line';
import { CheckoutSteps } from '@/components/shop/checkout-steps';
import { ButtonLink } from '@/components/ui/button';
import { Card, EmptyState, PageHeader } from '@/components/ui/display';
import { Alert } from '@/components/ui/form';
import { requireUser } from '@/lib/auth/session';
import { getCart } from '@/lib/cart';
import { formatRupiah } from '@/lib/format';

export const metadata: Metadata = { title: 'Keranjang' };

export default async function CartPage(): Promise<React.JSX.Element> {
  const user = await requireUser('/keranjang');
  const lines = await getCart(user.id);
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const blocked = lines.some((l) => l.problem);

  return (
    <div>
      <PageHeader title="Keranjang" description="Periksa jumlah pesanan sebelum lanjut ke pembayaran." />
      <CheckoutSteps current={1} />
      {lines.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart className="h-5 w-5" />}
          title="Keranjang masih kosong"
          action={<ButtonLink href="/produk">Lihat produk</ButtonLink>}
        >
          Pilih hasil panen yang Anda butuhkan dari katalog koperasi.
        </EmptyState>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <Card className="px-4 sm:px-6">
            <ul className="divide-y divide-[var(--color-border)]">
              {lines.map((line) => (
                <CartLine key={line.productId} line={line} />
              ))}
            </ul>
          </Card>
          <Card className="h-fit space-y-4 p-5 lg:sticky lg:top-24">
            <div className="flex justify-between text-sm">
              <span className="text-[var(--color-text-secondary)]">Subtotal ({lines.length} produk)</span>
              <span className="font-semibold">{formatRupiah(subtotal)}</span>
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">Ongkos kirim dihitung di halaman berikutnya. Ambil sendiri di gudang gratis.</p>
            {blocked && <Alert tone="warning">Perbaiki produk yang ditandai merah sebelum melanjutkan.</Alert>}
            {blocked ? (
              <span className="flex h-12 w-full items-center justify-center rounded-xl bg-[var(--color-border)] font-semibold text-[var(--color-text-muted)]">
                Lanjut ke checkout
              </span>
            ) : (
              <ButtonLink href="/checkout" size="lg" className="w-full">
                Lanjut ke checkout
              </ButtonLink>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
