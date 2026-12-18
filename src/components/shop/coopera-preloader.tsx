'use client';

import { ArrowUpRight, Sprout } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import {
  BayamIllustration,
  CabaiIllustration,
  SawiIllustration,
  TomatIllustration,
  WortelIllustration,
} from '@/components/shop/vegetable-art';

const SESSION_KEY = 'coopera_preloader_seen_v1';

const STATUS_LINES = [
  'MEMANEN SAWI SEGAR DARI PETANI',
  'MENYORTIR HASIL KOPERASI HARI INI',
  'MENYIAPKAN STOK GUDANG COOPERA',
];

/**
 * Spylt Milk-inspired full-screen preloader adapted to Coopera's earthy forest
 * green & gold palette, featuring cooperative vegetable illustrations (sawi,
 * cabai, tomat, wortel, bayam), liquid-clip brand fill, and curtain wipe reveal.
 */
export function CooperaPreloader({ storeName }: { storeName: string }): ReactNode {
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = (immediate = false): void => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    try {
      sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // Ignore storage errors in private browsing.
    }
    if (immediate) {
      setVisible(false);
      setClosing(false);
      return;
    }
    setClosing(true);
    closeTimerRef.current = setTimeout(() => {
      setVisible(false);
      setClosing(false);
    }, 720);
  };

  const startAnimation = (): (() => void) | undefined => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setClosing(false);
    setProgress(0);
    setVisible(true);

    if (reducedMotion) {
      setProgress(100);
      const t = setTimeout(() => dismiss(true), 450);
      return () => clearTimeout(t);
    }

    const durationMs = 2150;
    const start = performance.now();

    const tick = (now: number): void => {
      const raw = Math.min(1, (now - start) / durationMs);
      // Spylt-like punchy ease-out-expo acceleration with crisp finish
      const eased = raw === 1 ? 1 : 1 - Math.pow(2, -9 * raw);
      const pct = Math.min(100, Math.round(eased * 100));
      setProgress(pct);
      if (raw < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        closeTimerRef.current = setTimeout(() => dismiss(false), 240);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return undefined;
  };

  useEffect(() => {
    const handleReplay = (): void => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (closeTimerRef.current !== null) clearTimeout(closeTimerRef.current);
      startAnimation();
    };
    window.addEventListener('coopera:replay-intro', handleReplay);

    let seen = false;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('intro') === '1') {
        seen = false;
      } else {
        seen = sessionStorage.getItem(SESSION_KEY) === '1';
      }
    } catch {
      seen = false;
    }

    let cancelReduced: (() => void) | undefined;
    if (!seen) {
      cancelReduced = startAnimation();
    }

    return () => {
      window.removeEventListener('coopera:replay-intro', handleReplay);
      if (cancelReduced) cancelReduced();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (closeTimerRef.current !== null) clearTimeout(closeTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!visible) return null;

  const statusText =
    progress < 38 ? STATUS_LINES[0] : progress < 78 ? STATUS_LINES[1] : STATUS_LINES[2];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Memuat toko Coopera"
      className={`coopera-preloader fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[var(--color-brand-900)] px-5 py-6 text-white sm:px-10 sm:py-8 ${
        closing ? 'is-closing' : ''
      }`}
    >
      {/* Atmospheric cooperative glow & grid */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 80% 18%, rgba(234,179,8,0.22), transparent 42%), radial-gradient(circle at 18% 84%, rgba(90,158,90,0.38), transparent 48%)',
        }}
      />
      <div aria-hidden className="coopera-grid-overlay pointer-events-none absolute inset-0 opacity-60" />

      {/* Top bar */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold tracking-wider text-[var(--color-brand-100)]">
          <Sprout className="h-3.5 w-3.5 text-[#eab308]" aria-hidden />
          <span>{storeName}</span>
        </div>
        <button
          type="button"
          onClick={() => dismiss(false)}
          className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
        >
          Lewati
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </button>
      </div>

      {/* Center Spylt-style showcase with floating vegetables + rising clip-path wordmark */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center">
        <div aria-hidden className="intro-harvest">
          <div className="intro-harvest-ring" />
          <div className="coopera-veg-badge coopera-veg-1 intro-wortel"><WortelIllustration className="h-full w-full" /></div>
          <div className="coopera-veg-badge coopera-veg-2 intro-cabai"><CabaiIllustration className="h-full w-full" /></div>
          <div className="coopera-veg-badge coopera-veg-3 intro-sawi"><SawiIllustration className="h-full w-full" /></div>
          <div className="coopera-veg-badge coopera-veg-4 intro-bayam"><BayamIllustration className="h-full w-full" /></div>
          <div className="coopera-veg-badge coopera-veg-5 intro-tomat"><TomatIllustration className="h-full w-full" /></div>
        </div>

        {/* Giant Spylt-style stacked wordmark with rising harvest fill */}
        <div className="relative select-none text-center">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.28em] text-[#eab308] sm:text-xs">
            Segar Dari Lahan Anggota
          </p>
          <div className="relative inline-block">
            <span
              aria-hidden
              className="block font-display text-[4.2rem] leading-[0.88] tracking-tight text-transparent sm:text-[7rem] md:text-[8.5rem]"
              style={{ WebkitTextStroke: '1.5px rgba(212, 232, 212, 0.35)' }}
            >
              COOPERA
            </span>
            <span
              className="pointer-events-none absolute inset-0 block font-display text-[4.2rem] leading-[0.88] tracking-tight text-[var(--color-brand-50)] sm:text-[7rem] md:text-[8.5rem]"
              style={{
                clipPath: `inset(${100 - progress}% 0 0 0)`,
                transition: 'clip-path 80ms linear',
              }}
            >
              COOPERA
            </span>
          </div>
          <p className="mt-3 text-xs font-medium tracking-[0.18em] text-[var(--color-brand-200)] sm:text-sm">
            {statusText}
          </p>
        </div>
      </div>

      {/* Bottom progress bar & numeric counter */}
      <div className="relative z-10 mx-auto flex w-full max-w-4xl items-end justify-between gap-4 border-t border-white/15 pt-4">
        <div className="flex-1 space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--color-brand-200)]">
            <span>Koperasi Tani Indonesia</span>
            <span className="hidden sm:inline">Sawi · Bayam · Cabai · Tomat · Wortel</span>
          </div>
          <progress
            value={progress}
            max={100}
            aria-label="Progres memuat halaman Coopera"
            className="coopera-progress block h-2 w-full"
          />
        </div>
        <div
          aria-live="polite"
          className="font-mono text-3xl font-bold tabular-nums leading-none text-[#eab308] sm:text-5xl"
        >
          {String(progress).padStart(2, '0')}
          <span className="text-lg text-white/75 sm:text-2xl">%</span>
        </div>
      </div>
    </div>
  );
}

export function ReplayIntroButton(): ReactNode {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent('coopera:replay-intro'))}
      className="px-2 py-1 text-xs font-medium text-[var(--color-brand-200)] underline-offset-4 hover:text-white hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab308]"
    >
      Putar ulang intro
    </button>
  );
}

