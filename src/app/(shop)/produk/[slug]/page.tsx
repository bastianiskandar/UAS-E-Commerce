import { ArrowLeft, Package, ShieldCheck, Truck } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type React from 'react';

import { AddToCart } from '@/components/shop/add-to-cart';
import { Badge, ProductImage } from '@/components/ui/display';
import { getCurrentUser } from '@/lib/auth/session';
import { getProductBySlug } from '@/lib/catalog';
import { formatNumber, formatRupiah } from '@/lib/format';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await getProductBySlug((await params).slug);
  return { title: product?.name ?? 'Produk' };
}

export default async function ProductPage({ params }: Props): Promise<React.JSX.Element> {
  const { slug } = await params;
  const [product, user] = await Promise.all([getProductBySlug(slug), getCurrentUser()]);
  if (!product) notFound();

  return (
    <div>
      <Link href="/produk" className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-brand-700)]">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Kembali ke katalog
      </Link>

      <div className="grid gap-8 md:grid-cols-2">
        <div className="aspect-square overflow-hidden rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)]">
          <ProductImage name={product.name} imagePath={product.imagePath} />
        </div>

        <div>
          {product.categoryName && (
            <Link href={`/produk?kategori=${product.categorySlug}`} className="text-sm font-medium text-[var(--color-brand-700)] hover:underline">
              {product.categoryName}
            </Link>
          )}
          <h1 className="mt-1 font-display text-[2.2rem] leading-tight tracking-tight">{product.name}</h1>
          <p className="mt-3 text-[1.7rem] font-bold text-[var(--color-brand-800)]">
            {formatRupiah(product.price)}
            <span className="text-base font-normal text-[var(--color-text-muted)]"> / {product.unit}</span>
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            {product.stock === 0 ? (
              <Badge tone="gray">Stok habis</Badge>
            ) : product.stock <= 5 ? (
              <Badge tone="amber">Sisa {formatNumber(product.stock)} {product.unit}</Badge>
            ) : (
              <Badge tone="green">Tersedia {formatNumber(product.stock)} {product.unit}</Badge>
            )}
            {product.minOrder > 1 && (
              <Badge tone="brand">
                Minimal {product.minOrder} {product.unit}
              </Badge>
            )}
          </div>

          {product.description && <p className="mt-5 whitespace-pre-line leading-relaxed text-[var(--color-text-secondary)]">{product.description}</p>}

          <div className="mt-6">
            <AddToCart
              productId={product.id}
              unit={product.unit}
              stock={product.stock}
              minOrder={product.minOrder}
              signedIn={Boolean(user)}
              loginHref={`/masuk?next=${encodeURIComponent(`/produk/${product.slug}`)}`}
            />
          </div>

          <ul className="mt-8 space-y-3 border-t border-[var(--color-border)] pt-6 text-sm text-[var(--color-text-secondary)]">
            <li className="flex gap-2.5">
              <Package className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--color-brand-600)]" aria-hidden />
              Disetor langsung oleh petani anggota dan diperiksa petugas gudang.
            </li>
            <li className="flex gap-2.5">
              <Truck className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--color-brand-600)]" aria-hidden />
              Pilih layanan kurir dan lihat ongkir saat checkout, atau ambil sendiri di gudang tanpa biaya.
            </li>
            <li className="flex gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--color-brand-600)]" aria-hidden />
              Bayar aman lewat QRIS, transfer bank, atau e-wallet.
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
