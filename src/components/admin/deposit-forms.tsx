'use client';

import { HandCoins, LoaderCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useRef, useState, useTransition, type ReactNode } from 'react';

import { createDepositAction, payFarmerAction } from '@/app/actions/admin';
import { buttonClass } from '@/components/ui/button';
import { Alert, Select, SubmitButton, TextInput } from '@/components/ui/form';
import { formatRupiah } from '@/lib/format';
import type { ActionResult } from '@/lib/validation';

export function DepositForm({
  farmers,
  products,
}: {
  farmers: Array<{ id: string; name: string; village: string | null }>;
  products: Array<{ id: string; name: string; unit: string; price: number }>;
}): ReactNode {
  const router = useRouter();
  const [state, action] = useActionState<ActionResult | null, FormData>(createDepositAction, null);
  const formRef = useRef<HTMLFormElement>(null);
  const [productId, setProductId] = useState('');
  const [qty, setQty] = useState('');
  const [unitPrice, setUnitPrice] = useState('');
  const errors = state && !state.ok ? state.fieldErrors ?? {} : {};
  const product = products.find((p) => p.id === productId);
  const total = Number(qty) > 0 && Number(unitPrice) >= 0 ? Number(qty) * Number(unitPrice) : 0;

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      setProductId('');
      setQty('');
      setUnitPrice('');
      router.refresh();
    }
  }, [state, router]);

  return (
    <form ref={formRef} action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Select name="farmerId" label="Petani" defaultValue="" required error={errors.farmerId}>
          <option value="" disabled>
            Pilih petani
          </option>
          {farmers.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
              {f.village ? ` (${f.village})` : ''}
            </option>
          ))}
        </Select>
        <Select name="productId" label="Produk" value={productId} onChange={(e) => setProductId(e.target.value)} required error={errors.productId}>
          <option value="" disabled>
            Pilih produk
          </option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.unit})
            </option>
          ))}
        </Select>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput
          name="quantity"
          label={`Jumlah${product ? ` (${product.unit})` : ''}`}
          type="number"
          min={1}
          step={1}
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          required
          error={errors.quantity}
        />
        <TextInput
          name="unitPrice"
          label="Harga untuk petani per satuan (Rp)"
          type="number"
          min={0}
          step={100}
          value={unitPrice}
          onChange={(e) => setUnitPrice(e.target.value)}
          required
          error={errors.unitPrice}
          hint={product ? `Harga jual di toko: ${formatRupiah(product.price)} / ${product.unit}` : undefined}
        />
      </div>
      <TextInput name="notes" label="Catatan (opsional)" placeholder="Kualitas, kadar air, kondisi kemasan" error={errors.notes} />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[var(--color-brand-50)] px-4 py-3">
        <span className="text-sm text-[var(--color-brand-800)]">Hak petani untuk setoran ini</span>
        <span className="text-lg font-bold text-[var(--color-brand-900)]">{formatRupiah(total)}</span>
      </div>
      {state?.ok && <Alert tone="success">Setoran dicatat dan stok produk bertambah.</Alert>}
      {state && !state.ok && <Alert tone="error">{state.error}</Alert>}
      <SubmitButton pendingText="Mencatat…">Catat setoran</SubmitButton>
    </form>
  );
}

export function PayFarmerButton({ farmerId, name, total }: { farmerId: string; name: string; total: number }): ReactNode {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const pay = (): void => {
    if (!window.confirm(`Tandai semua setoran ${name} senilai ${formatRupiah(total)} sudah dibayar? Pastikan uang sudah diserahkan.`)) return;
    setError(null);
    start(async () => {
      const res = await payFarmerAction(farmerId);
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  };
  return (
    <div className="text-right">
      <button type="button" onClick={pay} disabled={pending} className={buttonClass('secondary', 'sm')}>
        {pending ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden /> : <HandCoins className="h-4 w-4" aria-hidden />}
        Tandai dibayar
      </button>
      {error && <p className="mt-1 text-xs text-[var(--color-danger-400)]">{error}</p>}
    </div>
  );
}
