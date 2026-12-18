import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type React from 'react';

import { ProductForm } from '@/components/admin/product-forms';
import { Card, PageHeader } from '@/components/ui/display';
import { requireStaff } from '@/lib/auth/session';
import { listCategories } from '@/lib/catalog';

export const metadata: Metadata = { title: 'Produk baru' };

export default async function NewProductPage(): Promise<React.JSX.Element> {
  await requireStaff('/admin/produk/baru', 'products:manage');
  const categories = await listCategories();
  return (
    <div className="max-w-3xl">
      <Link href="/admin/produk" className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-brand-700)]">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        Semua produk
      </Link>
      <PageHeader title="Produk baru" />
      <Card className="p-5 sm:p-6">
        <ProductForm product={null} categories={categories} />
      </Card>
    </div>
  );
}
