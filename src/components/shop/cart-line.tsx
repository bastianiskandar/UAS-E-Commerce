'use client';

import { LoaderCircle, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition, type ReactNode } from 'react';

import { removeFromCartAction, setCartQuantityAction } from '@/app/actions/shop';
import { QuantityStepper } from '@/components/shop/add-to-cart';
import { ProductImage } from '@/components/ui/display';
import { formatRupiah } from '@/lib/format';

export interface CartLineView {
  productId: string;
  slug: string;
  name: string;
  unit: string;
  price: number;
  stock: number;
  minOrder: number;
  imagePath: string | null;
  isActive: boolean;
  quantity: number;
  problem: string | null;
}

export function CartLine({ line }: { line: CartLineView }): ReactNode {
  const router = useRouter();
  const [qty, setQty] = useState(line.quantity);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const update = (next: number): void => {
    setQty(next);
    setError(null);
    start(async () => {
      const res = await setCartQuantityAction(line.productId, next);
      if (!res.ok) {
        setError(res.error);
        setQty(line.quantity);
      }
      router.refresh();
    });
  };
  const remove = (): void => {
    start(async () => {
      const res = await removeFromCartAction(line.productId);
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  };

  const canEdit = line.isActive && line.stock > 0;
  return (
    <li className="flex gap-3 py-4 sm:gap-4">
      <Link href={`/produk/${line.slug}`} className="h-20 w-20 flex-shrink-0 overflow-hidden rounded-xl border border-[var(--color-border)] sm:h-24 sm:w-24">
        <ProductImage name={line.name} imagePath={line.imagePath} className="[&_span]:text-xl" />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={`/produk/${line.slug}`} className="font-semibold hover:text-[var(--color-brand-700)]">
              {line.name}
            </Link>
            <p className="text-sm text-[var(--color-text-muted)]">
              {formatRupiah(line.price)} / {line.unit}
            </p>
          </div>
          <p className="whitespace-nowrap font-semibold">{formatRupiah(line.price * qty)}</p>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-3">
          {canEdit && (
            <QuantityStepper
              value={qty}
              min={line.minOrder}
              max={Math.max(line.stock, line.minOrder)}
              onChange={update}
              disabled={pending}
              label={`Jumlah ${line.name}`}
            />
          )}
          <button
            type="button"
            onClick={remove}
            disabled={pending}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-danger-100)] hover:text-[var(--color-danger-400)]"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
            Hapus
          </button>
          {pending && <LoaderCircle className="h-4 w-4 animate-spin text-[var(--color-text-muted)]" aria-label="Menyimpan" />}
        </div>
        {(error ?? line.problem) && <p className="mt-2 text-sm font-medium text-[var(--color-danger-400)]">{error ?? line.problem}</p>}
      </div>
    </li>
  );
}
