import { ArrowLeft, ClipboardCheck, ShieldCheck, Sprout } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type React from 'react';

import { getSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

const POINTS = [
  { icon: Sprout, text: 'Hasil panen langsung dari petani anggota' },
  { icon: ClipboardCheck, text: 'Setiap pesanan diperiksa validator koperasi' },
  { icon: ShieldCheck, text: 'Pembayaran aman lewat Midtrans' },
];

export default async function AuthLayout({ children }: Readonly<{ children: React.ReactNode }>): Promise<React.JSX.Element> {
  const settings = await getSettings();
  return (
    <div className="flex min-h-screen bg-[var(--color-surface)]">
      <aside className="relative hidden w-[44%] max-w-xl flex-col overflow-hidden bg-[var(--color-brand-900)] px-12 py-10 text-white lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 20% 15%, rgba(90,158,90,0.35), transparent 45%), radial-gradient(circle at 85% 85%, rgba(234,179,8,0.18), transparent 45%)',
          }}
        />
        <div aria-hidden className="coopera-grid-overlay pointer-events-none absolute inset-0 opacity-50" />
        <Link href="/" className="relative z-10 flex w-fit items-center gap-2.5">
          <Image src="/coopera-logo.png" alt="" width={38} height={38} className="h-[38px] w-[38px] rounded-lg bg-white p-0.5" priority />
          <span className="font-display text-2xl tracking-tight">{settings.storeName}</span>
        </Link>
        <div className="relative z-10 my-auto">
          <h2 className="max-w-sm font-display text-[2.4rem] leading-[1.1] tracking-tight">Belanja hasil panen, dukung petani anggota.</h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map((p) => (
              <li key={p.text} className="flex items-center gap-3 text-white/85">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10">
                  <p.icon className="h-[18px] w-[18px]" aria-hidden />
                </span>
                {p.text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative z-10 text-sm text-white/55">{settings.storeAddress}</p>
      </aside>

      <main className="flex flex-1 flex-col">
        <div className="flex items-center justify-between px-6 pt-6 sm:px-10">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] py-2 pl-2.5 pr-4 text-sm font-semibold text-[var(--color-text-secondary)] hover:border-[var(--color-brand-400)] hover:bg-[var(--color-brand-50)] hover:text-[var(--color-brand-800)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Ke beranda
          </Link>
          <Link href="/" className="flex items-center gap-2 lg:hidden">
            <Image src="/coopera-logo.png" alt="" width={30} height={30} className="h-[30px] w-[30px] rounded-lg" priority />
          </Link>
        </div>
        <div className="flex flex-1 items-center justify-center px-6 py-10 sm:px-10">
          <div className="w-full max-w-[26rem] animate-coopera-rise">{children}</div>
        </div>
      </main>
    </div>
  );
}
