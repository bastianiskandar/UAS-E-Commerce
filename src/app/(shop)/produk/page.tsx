import { Search } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type React from 'react';

import { ProductCard } from '@/components/shop/product-card';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { inputClass } from '@/components/ui/form';
import { listCategories, listProducts } from '@/lib/catalog';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Produk' };

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string; q?: string }>;
}): Promise<React.JSX.Element> {
  const { kategori, q } = await searchParams;
  const categorySlug = typeof kategori === 'string' ? kategori.slice(0, 60) : undefined;
  const query = typeof q === 'string' ? q.slice(0, 60) : undefined;
  const [categories, products] = await Promise.all([listCategories(), listProducts({ categorySlug, q: query })]);
  const active = categories.find((c) => c.slug === categorySlug);

  const chip = (selected: boolean): string =>
    cn(
      'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
      selected
        ? 'border-[var(--color-brand-600)] bg-[var(--color-brand-600)] text-white'
        : 'border-[var(--color-border-strong)] bg-[var(--color-surface-card)] hover:border-[var(--color-brand-400)] hover:bg-[var(--color-brand-50)]',
    );
  const href = (slug?: string): string => {
    const params = new URLSearchParams();
    if (slug) params.set('kategori', slug);
    if (query) params.set('q', query);
    const s = params.toString();
    return s ? `/produk?${s}` : '/produk';
  };

  return (
    <div>
      <PageHeader
        eyebrow="Katalog"
        title={active ? active.name : 'Semua produk'}
        description="Hasil panen petani anggota yang tersedia di gudang koperasi saat ini."
      />

      <form action="/produk" className="mb-4 flex gap-2" role="search">
        {categorySlug && <input type="hidden" name="kategori" value={categorySlug} />}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" aria-hidden />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Cari beras, cabai, gula aren…"
            aria-label="Cari produk"
            className={cn(inputClass, 'pl-10')}
          />
        </div>
      </form>

      <nav aria-label="Kategori" className="mb-6 flex flex-wrap gap-2">
        <Link href={href()} className={chip(!categorySlug)}>
          Semua
        </Link>
        {categories.map((c) => (
          <Link key={c.id} href={href(c.slug)} className={chip(c.slug === categorySlug)}>
            {c.name}
          </Link>
        ))}
      </nav>

      {products.length ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      ) : (
        <EmptyState icon={<Search className="h-5 w-5" />} title="Produk tidak ditemukan">
          {query ? `Tidak ada produk yang cocok dengan "${query}".` : 'Belum ada produk di kategori ini.'}{' '}
          <Link href="/produk" className="font-semibold text-[var(--color-brand-700)] hover:underline">
            Lihat semua produk
          </Link>
        </EmptyState>
      )}
    </div>
  );
}
