import { desc, eq } from 'drizzle-orm';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type React from 'react';

import { ProductForm, StockAdjustForm } from '@/components/admin/product-forms';
import { Card, PageHeader, StatCard } from '@/components/ui/display';
import { Alert } from '@/components/ui/form';
import { UUID } from '@/lib/actions';
import { requireStaff } from '@/lib/auth/session';
import { getProductById, listCategories } from '@/lib/catalog';
import { db, schema } from '@/lib/db';
import { formatDate, formatNumber, formatRupiah } from '@/lib/format';

export const metadata: Metadata = { title: 'Ubah produk' };

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ baru?: string }>;
}): Promise<React.JSX.Element> {
  const { id } = await params;
  const { baru } = await searchParams;
  await requireStaff(`/admin/produk/${id}`, 'products:manage');
  if (!UUID.test(id)) notFound();
  const [product, categories] = await Promise.all([getProductById(id), listCategories()]);
  if (!product) notFound();

  const deposits = await db
    .select({
      id: schema.deposits.id,
      quantity: schema.deposits.quantity,
      unitPrice: schema.deposits.unitPrice,
      createdAt: schema.deposits.createdAt,
      farmerName: schema.farmers.name,
    })
    .from(schema.deposits)
    .innerJoin(schema.farmers, eq(schema.farmers.id, schema.deposits.farmerId))
    .where(eq(schema.deposits.productId, id))
    .orderBy(desc(schema.deposits.createdAt))
    .limit(8);

  return (
    <div className="max-w-5xl">
      <Link href="/admin/produk" className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-brand-700)]">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Semua produk
      </Link>
      <PageHeader
        title={product.name}
        actions={
          product.isActive ? (
            <Link href={`/produk/${product.slug}`} target="_blank" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-brand-700)] hover:underline">
              Lihat di toko <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </Link>
          ) : undefined
        }
      />
      {baru && (
        <Alert tone="success" className="mb-4">
          Produk dibuat. Catat setoran petani untuk menambah stoknya.
        </Alert>
      )}
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <Card className="p-5 sm:p-6">
          <ProductForm
            product={{
              id: product.id,
              name: product.name,
              categoryId: product.categoryId,
              unit: product.unit,
              price: product.price,
              minOrder: product.minOrder,
              description: product.description,
              isActive: product.isActive,
              imagePath: product.imagePath,
            }}
            categories={categories}
          />
        </Card>
        <div className="space-y-4">
          <StatCard label="Stok di gudang" value={`${formatNumber(product.stock)}`} hint={product.unit} />
          <Card className="p-5">
            <h2 className="mb-1 font-semibold">Penyesuaian stok</h2>
            <p className="mb-3 text-xs text-[var(--color-text-secondary)]">Untuk barang rusak atau koreksi hitungan. Setiap perubahan dicatat beserta alasannya.</p>
            <StockAdjustForm productId={product.id} unit={product.unit} />
          </Card>
          <Card className="p-5">
            <h2 className="mb-2 font-semibold">Setoran terakhir</h2>
            {deposits.length === 0 ? (
              <p className="text-sm text-[var(--color-text-muted)]">Belum ada setoran.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {deposits.map((d) => (
                  <li key={d.id} className="flex justify-between gap-2">
                    <span className="truncate">
                      {d.farmerName}
                      <span className="block text-xs text-[var(--color-text-muted)]">{formatDate(d.createdAt)}</span>
                    </span>
                    <span className="whitespace-nowrap text-right tabular-nums">
                      {formatNumber(d.quantity)} {product.unit}
                      <span className="block text-xs text-[var(--color-text-muted)]">@ {formatRupiah(d.unitPrice)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
