'use client';

import Link from 'next/link';
import { useActionState, type ReactNode } from 'react';

import { loginAction, registerAction } from '@/app/actions/auth';
import { Alert, PasswordInput, PhoneInput, SubmitButton, TextInput } from '@/components/ui/form';
import type { ActionResult } from '@/lib/validation';

export function LoginForm({ next }: { next: string }): ReactNode {
  const [state, action] = useActionState<ActionResult | null, FormData>(loginAction, null);
  const errors = state && !state.ok ? state.fieldErrors ?? {} : {};
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <PhoneInput name="phone" label="Nomor HP" required autoFocus error={errors.phone} />
      <PasswordInput name="password" label="Password" autoComplete="current-password" required error={errors.password} />
      {state && !state.ok && <Alert tone="error">{state.error}</Alert>}
      <SubmitButton size="lg" className="w-full" pendingText="Memeriksa…">
        Masuk
      </SubmitButton>
      <p className="text-center text-sm text-[var(--color-text-secondary)]">
        Belum punya akun?{' '}
        <Link href={`/daftar?next=${encodeURIComponent(next)}`} className="font-semibold text-[var(--color-brand-700)] hover:underline">
          Daftar sekarang
        </Link>
      </p>
      <p className="text-center text-xs text-[var(--color-text-muted)]">Lupa password? Hubungi pengurus koperasi untuk mengatur ulang.</p>
    </form>
  );
}

export function RegisterForm({ next }: { next: string }): ReactNode {
  const [state, action] = useActionState<ActionResult | null, FormData>(registerAction, null);
  const errors = state && !state.ok ? state.fieldErrors ?? {} : {};
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <TextInput name="name" label="Nama lengkap" autoComplete="name" required autoFocus error={errors.name} />
      <PhoneInput name="phone" label="Nomor HP" required error={errors.phone} hint="Dipakai untuk masuk dan dihubungi soal pesanan." />
      <PasswordInput name="password" label="Password" autoComplete="new-password" required error={errors.password} hint="Minimal 8 karakter." />
      <PasswordInput name="confirm" label="Ulangi password" autoComplete="new-password" required error={errors.confirm} />
      {state && !state.ok && <Alert tone="error">{state.error}</Alert>}
      <SubmitButton size="lg" className="w-full" pendingText="Mendaftarkan…">
        Daftar
      </SubmitButton>
      <p className="text-center text-sm text-[var(--color-text-secondary)]">
        Sudah punya akun?{' '}
        <Link href={`/masuk?next=${encodeURIComponent(next)}`} className="font-semibold text-[var(--color-brand-700)] hover:underline">
          Masuk
        </Link>
      </p>
    </form>
  );
}
