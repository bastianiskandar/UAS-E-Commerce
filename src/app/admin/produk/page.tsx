import { Plus } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type React from 'react';

import { AddCategory } from '@/components/admin/product-forms';
import { ButtonLink } from '@/components/ui/button';
import { Badge, Card, PageHeader, ProductImage } from '@/components/ui/display';
import { requireStaff } from '@/lib/auth/session';
import { listCategories, listProducts } from '@/lib/catalog';
import { formatNumber, formatRupiah } from '@/lib/format';

export const metadata: Metadata = { title: 'Produk & stok' };

export default async function AdminProductsPage(): Promise<React.JSX.Element> {
  await requireStaff('/admin/produk', 'products:manage');
  const [products, categories] = await Promise.all([listProducts({ includeInactive: true }), listCategories()]);

  return (
    <div>
      <PageHeader
        title="Produk & stok"
        description="Atur harga jual dan tampilan produk. Stok bertambah dari setoran petani dan berkurang dari pesanan."
        actions={
          <ButtonLink href="/admin/produk/baru">
            <Plus className="h-4 w-4" aria-hidden />
            Produk baru
          </ButtonLink>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[1fr_280px]">
        <Card className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="border-b border-[var(--color-border)] text-left text-xs uppercase tracking-wider text-[var(--color-text-muted)]">
              <tr>
                <th className="px-4 py-3 font-semibold">Produk</th>
                <th className="px-4 py-3 font-semibold">Kategori</th>
                <th className="px-4 py-3 text-right font-semibold">Harga</th>
                <th className="px-4 py-3 text-right font-semibold">Stok</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)]">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-[var(--color-surface)]">
                  <td className="px-4 py-2.5">
                    <Link href={`/admin/produk/${p.id}`} className="flex items-center gap-3 font-medium hover:text-[var(--color-brand-700)]">
                      <span className="h-10 w-10 flex-shrink-0 overflow-hidden rounded-lg border border-[var(--color-border)]">
                        <ProductImage name={p.name} imagePath={p.imagePath} className="[&_span]:text-sm" />
                      </span>
                      {p.name}
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-[var(--color-text-secondary)]">{p.categoryName ?? '-'}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums">
                    {formatRupiah(p.price)}
                    <span className="text-xs text-[var(--color-text-muted)]"> /{p.unit}</span>
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">
                    {p.stock === 0 ? <Badge tone="red">Habis</Badge> : p.stock <= 5 ? <Badge tone="amber">{formatNumber(p.stock)}</Badge> : formatNumber(p.stock)}
                  </td>
                  <td className="px-4 py-2.5">{p.isActive ? <Badge tone="green">Tampil</Badge> : <Badge tone="gray">Disembunyikan</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card className="h-fit p-5">
          <h2 className="mb-3 font-semibold">Kategori</h2>
          <ul className="mb-4 space-y-1.5 text-sm">
            {categories.map((c) => (
              <li key={c.id} className="flex justify-between">
                <span>{c.name}</span>
                <span className="text-[var(--color-text-muted)]">{c.productCount} produk</span>
              </li>
            ))}
          </ul>
          <AddCategory />
        </Card>
      </div>
    </div>
  );
}
