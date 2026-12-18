import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import type React from 'react';

import { LoginForm } from '@/components/shop/auth-forms';
import { safeNext } from '@/lib/actions';
import { isStaff } from '@/lib/auth/roles';
import { getCurrentUser } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'Masuk' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }): Promise<React.JSX.Element> {
  const user = await getCurrentUser();
  const next = safeNext((await searchParams).next, '');
  if (user) redirect(next || (isStaff(user.role) ? '/admin' : '/produk'));
  return (
    <>
      <h1 className="font-display text-[2.2rem] leading-tight tracking-tight">Selamat datang</h1>
      <p className="mb-7 mt-1.5 text-[15px] text-[var(--color-text-secondary)]">Masuk dengan nomor HP yang terdaftar.</p>
      <LoginForm next={next} />
    </>
  );
}
