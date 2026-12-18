'use client';

import { useActionState, type ReactNode } from 'react';

import { changePasswordAction, updateProfileAction } from '@/app/actions/shop';
import { Alert, PasswordInput, SubmitButton, TextArea, TextInput } from '@/components/ui/form';
import type { ActionResult } from '@/lib/validation';

export function ProfileForm({
  defaults,
}: {
  defaults: { name: string; email: string; address: string; city: string; postalCode: string };
}): ReactNode {
  const [state, action] = useActionState<ActionResult | null, FormData>(updateProfileAction, null);
  const errors = state && !state.ok ? state.fieldErrors ?? {} : {};
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput name="name" label="Nama" defaultValue={defaults.name} autoComplete="name" required error={errors.name} />
        <TextInput name="email" label="Email (opsional)" type="email" defaultValue={defaults.email} autoComplete="email" error={errors.email} />
      </div>
      <TextArea name="address" label="Alamat pengiriman" defaultValue={defaults.address} autoComplete="street-address" error={errors.address} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput name="city" label="Kota/Kabupaten" defaultValue={defaults.city} autoComplete="address-level2" error={errors.city} />
        <TextInput name="postalCode" label="Kode pos" defaultValue={defaults.postalCode} inputMode="numeric" autoComplete="postal-code" error={errors.postalCode} />
      </div>
      {state?.ok && <Alert tone="success">Profil tersimpan.</Alert>}
      {state && !state.ok && <Alert tone="error">{state.error}</Alert>}
      <SubmitButton pendingText="Menyimpan…">Simpan profil</SubmitButton>
    </form>
  );
}

export function PasswordForm(): ReactNode {
  const [state, action] = useActionState<ActionResult | null, FormData>(changePasswordAction, null);
  const errors = state && !state.ok ? state.fieldErrors ?? {} : {};
  return (
    <form action={action} className="space-y-4">
      <PasswordInput name="current" label="Password lama" autoComplete="current-password" required error={errors.current} />
      <div className="grid gap-4 sm:grid-cols-2">
        <PasswordInput name="password" label="Password baru" autoComplete="new-password" required error={errors.password} hint="Minimal 8 karakter." />
        <PasswordInput name="confirm" label="Ulangi password baru" autoComplete="new-password" required error={errors.confirm} />
      </div>
      {state?.ok && <Alert tone="success">Password diganti. Perangkat lain sudah dikeluarkan dari akun ini.</Alert>}
      {state && !state.ok && <Alert tone="error">{state.error}</Alert>}
      <SubmitButton variant="outline" pendingText="Menyimpan…">
        Ganti password
      </SubmitButton>
    </form>
  );
}
