'use client';

import { useActionState, type ReactNode } from 'react';

import { saveSettingsAction } from '@/app/actions/admin';
import { Alert, SubmitButton, TextArea, TextInput } from '@/components/ui/form';
import type { StoreSettings } from '@/lib/settings';
import type { ActionResult } from '@/lib/validation';

export function SettingsForm({ settings }: { settings: StoreSettings }): ReactNode {
  const [state, action] = useActionState<ActionResult | null, FormData>(saveSettingsAction, null);
  const errors = state && !state.ok ? state.fieldErrors ?? {} : {};
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput name="storeName" label="Nama koperasi" defaultValue={settings.storeName} required error={errors.storeName} />
        <TextInput name="storePhone" label="Nomor telepon" defaultValue={settings.storePhone} error={errors.storePhone} />
      </div>
      <TextInput name="storeTagline" label="Slogan di beranda" defaultValue={settings.storeTagline} error={errors.storeTagline} />
      <TextArea name="storeAddress" label="Alamat gudang" defaultValue={settings.storeAddress} error={errors.storeAddress} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput name="deliveryFee" label="Ongkos kirim (Rp)" type="number" min={0} step={500} defaultValue={settings.deliveryFee} required error={errors.deliveryFee} />
        <TextInput
          name="orderPrefix"
          label="Awalan kode pesanan"
          defaultValue={settings.orderPrefix}
          required
          error={errors.orderPrefix}
          hint="2 sampai 5 huruf. Hanya berlaku untuk pesanan baru."
        />
      </div>
      <TextArea name="pickupNote" label="Keterangan ambil di koperasi" defaultValue={settings.pickupNote} error={errors.pickupNote} />
      {state?.ok && <Alert tone="success">Pengaturan tersimpan.</Alert>}
      {state && !state.ok && <Alert tone="error">{state.error}</Alert>}
      <SubmitButton pendingText="Menyimpan…">Simpan pengaturan</SubmitButton>
    </form>
  );
}
