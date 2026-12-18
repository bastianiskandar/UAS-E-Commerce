import Link from 'next/link';
import type { ReactNode } from 'react';

import { Badge, ProductImage } from '@/components/ui/display';
import type { ProductCard as Product } from '@/lib/catalog';
import { formatNumber, formatRupiah } from '@/lib/format';

export function ProductCard({ product }: { product: Product }): ReactNode {
  const soldOut = product.stock === 0;
  const low = !soldOut && product.stock <= 5;
  return (
    <Link
      href={`/produk/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] transition-shadow duration-200 hover:shadow-[0_12px_30px_-16px_rgba(15,42,15,0.35)]"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[var(--color-surface)]">
        <ProductImage name={product.name} imagePath={product.imagePath} className="transition-transform duration-300 group-hover:scale-[1.03]" />
        {soldOut && (
          <span className="absolute inset-0 grid place-items-center bg-white/60 text-sm font-semibold text-[var(--color-text-secondary)]">Stok habis</span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-3.5">
        {product.categoryName && <p className="text-xs text-[var(--color-text-muted)]">{product.categoryName}</p>}
        <p className="mt-0.5 line-clamp-2 font-semibold leading-snug text-[var(--color-text-primary)]">{product.name}</p>
        <div className="mt-auto pt-3">
          <p className="text-[17px] font-bold text-[var(--color-brand-800)]">
            {formatRupiah(product.price)}
            <span className="text-xs font-normal text-[var(--color-text-muted)]"> / {product.unit}</span>
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            {low ? (
              <Badge tone="amber">Sisa {formatNumber(product.stock)}</Badge>
            ) : !soldOut ? (
              <span className="text-xs text-[var(--color-text-muted)]">Stok {formatNumber(product.stock)}</span>
            ) : null}
          </div>
        </div>
      </div>
    </Link>
  );
}
