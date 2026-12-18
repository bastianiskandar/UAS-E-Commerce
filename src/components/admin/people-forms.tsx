'use client';

import { KeyRound, LoaderCircle, Pencil, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useActionState, useEffect, useState, useTransition, type ReactNode } from 'react';

import { resetPasswordAction, saveFarmerAction, setFarmerActiveAction, updateUserAction } from '@/app/actions/admin';
import { buttonClass } from '@/components/ui/button';
import { Alert, inputClass, PhoneInput, SubmitButton, TextInput } from '@/components/ui/form';
import { ROLE_LABELS, type Role } from '@/lib/auth/roles';
import type { ActionResult } from '@/lib/validation';

export interface FarmerValues {
  id: string;
  name: string;
  phone: string;
  village: string;
  notes: string;
  isActive: boolean;
}

export function FarmerForm({ farmer, onDone }: { farmer: FarmerValues | null; onDone?: () => void }): ReactNode {
  const router = useRouter();
  const [state, action] = useActionState<ActionResult | null, FormData>(saveFarmerAction, null);
  const errors = state && !state.ok ? state.fieldErrors ?? {} : {};
  useEffect(() => {
    if (state?.ok) {
      router.refresh();
      onDone?.();
    }
  }, [state, router, onDone]);
  return (
    <form action={action} className="space-y-3">
      {farmer && <input type="hidden" name="id" value={farmer.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <TextInput name="name" label="Nama petani" defaultValue={farmer?.name} required error={errors.name} />
        <PhoneInput name="phone" label="Nomor HP (opsional)" defaultValue={farmer?.phone} error={errors.phone} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextInput name="village" label="Desa / kecamatan" defaultValue={farmer?.village} error={errors.village} />
        <TextInput name="notes" label="Catatan" defaultValue={farmer?.notes} placeholder="Komoditas utama, rekening, …" error={errors.notes} />
      </div>
      {state && !state.ok && <Alert tone="error">{state.error}</Alert>}
      <SubmitButton size="sm" pendingText="Menyimpan…">
        {farmer ? 'Simpan' : 'Tambah petani'}
      </SubmitButton>
    </form>
  );
}

export function NewFarmer(): ReactNode {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={buttonClass('primary')}>
        <Plus className="h-4 w-4" aria-hidden />
        Petani baru
      </button>
    );
  }
  return (
    <div className="w-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
      <FarmerForm farmer={null} onDone={() => setOpen(false)} />
    </div>
  );
}

export function FarmerRowActions({ farmer }: { farmer: FarmerValues }): ReactNode {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const toggle = (): void => {
    start(async () => {
      await setFarmerActiveAction(farmer.id, !farmer.isActive);
      router.refresh();
    });
  };
  return (
    <div>
      <div className="flex justify-end gap-1">
        <button type="button" onClick={() => setEditing((e) => !e)} className={buttonClass('ghost', 'sm')} aria-label={`Ubah ${farmer.name}`}>
          <Pencil className="h-4 w-4" aria-hidden />
        </button>
        <button type="button" onClick={toggle} disabled={pending} className={buttonClass('ghost', 'sm')}>
          {pending && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />}
          {farmer.isActive ? 'Nonaktifkan' : 'Aktifkan'}
        </button>
      </div>
      {editing && (
        <div className="mt-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-left">
          <FarmerForm farmer={farmer} onDone={() => setEditing(false)} />
        </div>
      )}
    </div>
  );
}

const ROLE_OPTIONS: Role[] = ['customer', 'farmer', 'operator', 'validator', 'admin'];

export function UserRowActions({
  userId,
  name,
  role,
  status,
  isSelf,
}: {
  userId: string;
  name: string;
  role: Role;
  status: 'active' | 'suspended';
  isSelf: boolean;
}): ReactNode {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);

  if (isSelf) return <span className="text-xs text-[var(--color-text-muted)]">Akun Anda</span>;

  const change = (patch: { role?: Role; status?: 'active' | 'suspended' }, confirmText: string): void => {
    if (!window.confirm(confirmText)) return;
    setError(null);
    start(async () => {
      const res = await updateUserAction(userId, patch);
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  };
  const reset = (): void => {
    if (!window.confirm(`Atur ulang password ${name}? Password lama tidak berlaku lagi.`)) return;
    start(async () => {
      const res = await resetPasswordAction(userId);
      if (res.ok) setTempPassword(res.data.password);
      else setError(res.error);
    });
  };

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        <select
          aria-label={`Peran ${name}`}
          value={role}
          disabled={pending}
          onChange={(e) => change({ role: e.target.value as Role }, `Ubah peran ${name} menjadi ${ROLE_LABELS[e.target.value as Role]}?`)}
          className={`${inputClass} h-9 w-auto py-1 text-sm`}
        >
          {ROLE_OPTIONS.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            change(
              { status: status === 'active' ? 'suspended' : 'active' },
              status === 'active' ? `Nonaktifkan akun ${name}? Ia langsung keluar dari semua perangkat.` : `Aktifkan kembali akun ${name}?`,
            )
          }
          className={buttonClass('ghost', 'sm', status === 'active' ? 'text-[var(--color-danger-400)]' : '')}
        >
          {status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}
        </button>
        <button type="button" disabled={pending} onClick={reset} className={buttonClass('ghost', 'sm')} aria-label={`Atur ulang password ${name}`} title="Atur ulang password">
          <KeyRound className="h-4 w-4" aria-hidden />
        </button>
      </div>
      {tempPassword && (
        <p className="rounded-lg bg-[var(--color-amber-100)] px-2.5 py-1.5 text-xs text-[#92400e]">
          Password sementara: <span className="font-mono font-bold">{tempPassword}</span>. Berikan langsung ke {name}, lalu minta ia menggantinya.
        </p>
      )}
      {error && <p className="text-xs text-[var(--color-danger-400)]">{error}</p>}
    </div>
  );
}
