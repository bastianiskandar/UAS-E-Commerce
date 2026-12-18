import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import type React from 'react';

import { RegisterForm } from '@/components/shop/auth-forms';
import { safeNext } from '@/lib/actions';
import { getCurrentUser } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Daftar' };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }): Promise<React.JSX.Element> {
  const next = safeNext((await searchParams).next, '');
  if (await getCurrentUser()) redirect(next || '/produk');
  return (
    <>
      <h1 className="font-display text-[2.2rem] leading-tight tracking-tight">Buat akun</h1>
      <p className="mb-7 mt-1.5 text-[15px] text-[var(--color-text-secondary)]">Daftar gratis untuk mulai memesan dari koperasi.</p>
      <RegisterForm next={next} />
    </>
  );
}
