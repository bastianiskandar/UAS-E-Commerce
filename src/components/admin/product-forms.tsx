'use client';

import { ImageIcon, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useRef, useState, useTransition, type ReactNode } from 'react';

import { addCategoryAction, adjustStockAction, saveProductAction } from '@/app/actions/admin';
import { buttonClass } from '@/components/ui/button';
import { ProductImage } from '@/components/ui/display';
import { Alert, inputClass, Select, SubmitButton, TextArea, TextInput } from '@/components/ui/form';
import { IMAGE_MAX_BYTES } from '@/lib/constants';
import type { ActionResult } from '@/lib/validation';

export interface ProductFormValues {
  id?: string;
  name: string;
  categoryId: string | null;
  unit: string;
  price: number;
  minOrder: number;
  description: string;
  isActive: boolean;
  imagePath: string | null;
}

export function ProductForm({ product, categories }: { product: ProductFormValues | null; categories: Array<{ id: string; name: string }> }): ReactNode {
  const router = useRouter();
  const [state, action] = useActionState<ActionResult<{ id: string }> | null, FormData>(saveProductAction, null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const errors = state && !state.ok ? state.fieldErrors ?? {} : {};

  useEffect(() => {
    if (state?.ok) {
      if (!product) router.push(`/admin/produk/${state.data.id}?baru=1`);
      else router.refresh();
    }
  }, [state, product, router]);

  return (
    <form action={action} className="space-y-4">
      {product?.id && <input type="hidden" name="id" value={product.id} />}
      <div className="flex flex-col gap-4 sm:flex-row">
        <div className="w-full sm:w-44">
          <div className="aspect-square overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
            {preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={preview} alt="Pratinjau foto" className="h-full w-full object-cover" />
            ) : (
              <ProductImage name={product?.name || 'Produk baru'} imagePath={product?.imagePath ?? null} />
            )}
          </div>
          <label className={buttonClass('outline', 'sm', 'mt-2 w-full')}>
            <ImageIcon className="h-4 w-4" aria-hidden />
            {product?.imagePath || preview ? 'Ganti foto' : 'Unggah foto'}
            <input
              type="file"
              name="image"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                setFileError(null);
                if (!f) return setPreview(null);
                if (f.size > IMAGE_MAX_BYTES) {
                  setFileError('Ukuran foto maksimal 3 MB.');
                  e.target.value = '';
                  return setPreview(null);
                }
                setPreview(URL.createObjectURL(f));
              }}
            />
          </label>
          <p className="mt-1 text-center text-xs text-[var(--color-text-muted)]">JPG, PNG, atau WEBP, maks. 3 MB</p>
          {fileError && <p className="mt-1 text-center text-xs font-medium text-[var(--color-danger-400)]">{fileError}</p>}
        </div>
        <div className="flex-1 space-y-4">
          <TextInput name="name" label="Nama produk" defaultValue={product?.name} required error={errors.name} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select name="categoryId" label="Kategori" defaultValue={product?.categoryId ?? ''} error={errors.categoryId}>
              <option value="">Tanpa kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <TextInput name="unit" label="Satuan" defaultValue={product?.unit} placeholder="kg, ikat, karung 5 kg" required error={errors.unit} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput name="price" label="Harga jual per satuan (Rp)" type="number" min={1} step={1} defaultValue={product?.price} required error={errors.price} />
            <TextInput name="minOrder" label="Minimal pembelian" type="number" min={1} step={1} defaultValue={product?.minOrder ?? 1} required error={errors.minOrder} />
          </div>
        </div>
      </div>
      <TextArea name="description" label="Deskripsi" defaultValue={product?.description} rows={4} error={errors.description} />
      <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium">
        <input type="checkbox" name="isActive" defaultChecked={product?.isActive ?? true} className="h-4 w-4 accent-[var(--color-brand-600)]" />
        Tampilkan di toko
      </label>
      {state?.ok && product && <Alert tone="success">Produk tersimpan.</Alert>}
      {state && !state.ok && <Alert tone="error">{state.error}</Alert>}
      <SubmitButton pendingText="Menyimpan…">{product ? 'Simpan perubahan' : 'Tambah produk'}</SubmitButton>
      {!product && <p className="text-xs text-[var(--color-text-muted)]">Stok awal 0. Stok bertambah lewat pencatatan setoran petani.</p>}
    </form>
  );
}

export function StockAdjustForm({ productId, unit }: { productId: string; unit: string }): ReactNode {
  const router = useRouter();
  const [state, action] = useActionState<ActionResult | null, FormData>(adjustStockAction, null);
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state && !state.ok ? state.fieldErrors ?? {} : {};
  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      router.refresh();
    }
  }, [state, router]);
  return (
    <form ref={formRef} action={action} className="space-y-3">
      <input type="hidden" name="productId" value={productId} />
      <TextInput name="delta" label={`Perubahan stok (${unit})`} type="number" step={1} placeholder="-3 untuk rusak, 5 untuk koreksi" required error={errors.delta} />
      <TextInput name="reason" label="Alasan" placeholder="Busuk saat penyimpanan, salah hitung, …" required error={errors.reason} />
      {state?.ok && <Alert tone="success">Stok diperbarui.</Alert>}
      {state && !state.ok && !Object.keys(errors).length && <Alert tone="error">{state.error}</Alert>}
      <SubmitButton variant="outline" pendingText="Menyimpan…">
        Sesuaikan stok
      </SubmitButton>
    </form>
  );
}

export function AddCategory(): ReactNode {
  const router = useRouter();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const add = (): void => {
    setError(null);
    start(async () => {
      const res = await addCategoryAction(name);
      if (res.ok) {
        setName('');
        router.refresh();
      } else setError(res.error);
    });
  };
  return (
    <div>
      <div className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Kategori baru"
          aria-label="Nama kategori baru"
          className={inputClass}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
        />
        <button type="button" onClick={add} disabled={pending || name.trim().length < 2} className={buttonClass('outline')}>
          <Plus className="h-4 w-4" aria-hidden />
          Tambah
        </button>
      </div>
      {error && <p className="mt-1.5 text-xs font-medium text-[var(--color-danger-400)]">{error}</p>}
    </div>
  );
}
