import { Apple, ArrowRight, Carrot, ClipboardCheck, CookingPot, Leaf, Package, ShieldCheck, Sprout, Truck, Warehouse, Wallet, Wheat } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import type React from 'react';

import { ProductCard } from '@/components/shop/product-card';
import { ButtonLink } from '@/components/ui/button';
import { getCurrentUser } from '@/lib/auth/session';
import { listCategories, listProducts } from '@/lib/catalog';
import { getSettings } from '@/lib/settings';

const STEPS = [
  {
    icon: Sprout,
    title: 'Petani menyetor hasil panen',
    text: 'Petani anggota membawa hasil panen ke gudang koperasi. Setiap setoran dicatat beserta harga yang menjadi hak petani.',
  },
  {
    icon: ClipboardCheck,
    title: 'Koperasi memeriksa dan menjual',
    text: 'Petugas memeriksa kualitas, menimbang, lalu menampilkan stoknya di toko ini dengan harga yang jelas.',
  },
  {
    icon: Wallet,
    title: 'Anda memesan dan membayar',
    text: 'Bayar lewat QRIS, transfer bank, atau e-wallet. Validator memeriksa pesanan sebelum dikemas dan dikirim.',
  },
];

const TRUST = [
  { icon: ShieldCheck, title: 'Pembayaran aman', text: 'Diproses Midtrans. Data kartu dan rekening tidak pernah disimpan koperasi.' },
  { icon: ClipboardCheck, title: 'Pesanan divalidasi', text: 'Setiap pesanan diperiksa petugas sebelum dikirim, dan Anda mengonfirmasi saat barang diterima.' },
  { icon: Warehouse, title: 'Langsung dari gudang', text: 'Stok yang tampil adalah stok nyata di gudang koperasi, diperbarui setiap ada setoran dan pesanan.' },
];

function categoryIcon(name: string): typeof Package {
  const key = name.toLowerCase();
  if (key.includes('beras')) return Wheat;
  if (key.includes('sayur')) return Leaf;
  if (key.includes('bumbu')) return CookingPot;
  if (key.includes('buah')) return Apple;
  if (key.includes('palawija')) return Carrot;
  return Package;
}

export default async function HomePage(): Promise<React.JSX.Element> {
  const [settings, user, products, categories] = await Promise.all([getSettings(), getCurrentUser(), listProducts(), listCategories()]);
  const featured = products.filter((p) => p.stock > 0).slice(0, 8);

  return (
    <div className="space-y-14">

      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-[var(--color-brand-900)] px-6 py-12 text-white sm:px-10 sm:py-16">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 85% 15%, rgba(234,179,8,0.22), transparent 40%), radial-gradient(circle at 10% 90%, rgba(90,158,90,0.4), transparent 45%)',
          }}
        />
        <div aria-hidden className="coopera-grid-overlay pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative grid items-center gap-4 lg:grid-cols-[1.05fr_0.95fr] lg:gap-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#eab308]">Coopera · {settings.storeName}</p>
            <h1 className="mt-3 font-display text-[2.6rem] leading-[1.05] tracking-tight sm:text-[3.4rem]">
              Hasil panen petani, langsung dari koperasi ke dapur Anda.
            </h1>
            <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-white/80">{settings.storeTagline}</p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <ButtonLink href="/produk" size="lg" className="bg-white text-[var(--color-brand-900)] shadow-none hover:bg-[var(--color-brand-50)]">
                Belanja sekarang
                <ArrowRight className="h-5 w-5" aria-hidden />
              </ButtonLink>
              {!user && (
                <ButtonLink href="/daftar" size="lg" variant="outline" className="border-white/30 bg-white/10 text-white hover:bg-white/20 hover:border-white/50">
                  Daftar akun
                </ButtonLink>
              )}
            </div>
          </div>

          <div className="grid h-60 grid-cols-[1.6fr_1fr] grid-rows-2 gap-2 overflow-hidden rounded-3xl sm:h-80 lg:h-[350px]">
            <div className="relative row-span-2 overflow-hidden">
              <Image src="/harvest/sawi.jpg" alt="Sawi hijau segar" fill priority sizes="(min-width: 1024px) 28vw, 60vw" className="object-cover" />
              <span className="absolute bottom-4 left-4 rounded-full bg-black/55 px-3 py-1 text-xs font-semibold text-white">Koleksi hasil tani</span>
            </div>
            <div className="relative overflow-hidden">
              <Image src="/harvest/tomat.jpg" alt="Tomat merah segar" fill sizes="(min-width: 1024px) 18vw, 40vw" className="object-cover" />
            </div>
            <div className="relative overflow-hidden">
              <Image src="/harvest/cabai-merah.jpg" alt="Cabai merah segar" fill sizes="(min-width: 1024px) 18vw, 40vw" className="object-cover" />
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      {categories.length > 0 && (
        <section aria-labelledby="kategori">
          <div className="mb-4">
            <h2 id="kategori" className="font-display text-[1.8rem] leading-tight">Jelajahi kategori</h2>
            <p className="text-sm text-[var(--color-text-secondary)]">Pilih kelompok hasil panen yang Anda cari.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {categories.map((c) => {
              const Icon = categoryIcon(c.name);
              return (
              <Link
                key={c.id}
                href={`/produk?kategori=${c.slug}`}
                className="group rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4 transition duration-200 hover:-translate-y-0.5 hover:border-[var(--color-brand-400)] hover:shadow-md"
              >
                <span className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-[var(--color-brand-50)] text-[var(--color-brand-700)] transition-colors group-hover:bg-[var(--color-brand-100)]">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="block text-sm font-semibold text-[var(--color-text-primary)]">{c.name}</span>
                <span className="mt-0.5 block text-xs text-[var(--color-text-muted)]">{c.productCount} produk</span>
              </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Featured */}
      <section aria-labelledby="pilihan">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 id="pilihan" className="font-display text-[1.8rem] leading-tight">
              Tersedia minggu ini
            </h2>
            <p className="text-sm text-[var(--color-text-secondary)]">Stok terbaru dari setoran petani anggota.</p>
          </div>
          <Link href="/produk" className="flex items-center gap-1 text-sm font-semibold text-[var(--color-brand-700)] hover:underline">
            Semua produk <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {featured.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* How it works */}
      <section aria-labelledby="cara-kerja" className="rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 sm:p-10">
        <h2 id="cara-kerja" className="font-display text-[1.8rem] leading-tight">
          Cara kerjanya
        </h2>
        <ol className="mt-6 grid gap-6 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="relative">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--color-brand-50)] text-[var(--color-brand-700)]">
                  <s.icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">Langkah {i + 1}</span>
              </div>
              <p className="mt-3 font-semibold">{s.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--color-text-secondary)]">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Trust */}
      <section aria-labelledby="kepercayaan" className="grid gap-4 md:grid-cols-3">
        <h2 id="kepercayaan" className="sr-only">
          Kenapa belanja di sini
        </h2>
        {TRUST.map((t) => (
          <div key={t.title} className="flex gap-3 rounded-2xl bg-[var(--color-brand-50)] p-5">
            <t.icon className="mt-0.5 h-5 w-5 flex-shrink-0 text-[var(--color-brand-700)]" aria-hidden />
            <div>
              <p className="font-semibold text-[var(--color-brand-900)]">{t.title}</p>
              <p className="mt-1 text-sm text-[var(--color-brand-800)]/85">{t.text}</p>
            </div>
          </div>
        ))}
      </section>

      {/* Delivery note */}
      <section className="flex flex-col items-start gap-4 rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="flex gap-3">
          <Truck className="mt-1 h-6 w-6 flex-shrink-0 text-[var(--color-brand-600)]" aria-hidden />
          <div>
            <p className="font-semibold">Diantar atau ambil sendiri</p>
            <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{settings.pickupNote}</p>
          </div>
        </div>
        <ButtonLink href="/produk" variant="secondary">
          Mulai belanja
        </ButtonLink>
      </section>
    </div>
  );
}
