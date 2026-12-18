import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import type React from 'react';

import { CheckoutForm } from '@/components/shop/checkout-form';
import { CheckoutSteps } from '@/components/shop/checkout-steps';
import { Card, PageHeader } from '@/components/ui/display';
import { requireUser } from '@/lib/auth/session';
import { getCart } from '@/lib/cart';
import { formatRupiah } from '@/lib/format';
import { getSettings } from '@/lib/settings';
import { estimateCartWeightGrams, shippingMode, shippingOriginLabel } from '@/lib/shipping/rajaongkir';
import { formatPhone } from '@/lib/utils/phone';

export const metadata: Metadata = { title: 'Checkout' };

export default async function CheckoutPage(): Promise<React.JSX.Element> {
  const user = await requireUser('/checkout');
  const [lines, settings] = await Promise.all([getCart(user.id), getSettings()]);
  if (!lines.length || lines.some((l) => l.problem)) redirect('/keranjang');
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const weightGrams = estimateCartWeightGrams(lines.map((l) => ({ unit: l.unit, quantity: l.quantity })));
  const address = [user.address, user.city, user.postalCode].filter(Boolean).join(', ');

  return (
    <div>
      <PageHeader title="Checkout" description="Pilih pengiriman RajaOngkir atau ambil sendiri, lalu bayar aman lewat Midtrans." />
      <CheckoutSteps current={2} />
      <Card className="mb-6 p-4 sm:p-5">
        <p className="mb-2 text-sm font-semibold">Produk yang dipesan</p>
        <ul className="space-y-1.5 text-sm">
          {lines.map((l) => (
            <li key={l.productId} className="flex justify-between gap-3">
              <span className="text-[var(--color-text-secondary)]">
                {l.name} <span className="text-[var(--color-text-muted)]">× {l.quantity} {l.unit}</span>
              </span>
              <span className="whitespace-nowrap">{formatRupiah(l.price * l.quantity)}</span>
            </li>
          ))}
        </ul>
      </Card>
      <CheckoutForm
        subtotal={subtotal}
        deliveryFee={settings.deliveryFee}
        pickupNote={settings.pickupNote}
        shippingMode={shippingMode()}
        originLabel={shippingOriginLabel()}
        weightGrams={weightGrams}
        defaults={{
          name: user.name,
          phone: formatPhone(user.phone),
          address,
          cityQuery: user.city ?? '',
        }}
      />
    </div>
  );
}
