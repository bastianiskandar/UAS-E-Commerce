import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

const STEPS = ['Keranjang', 'Pengiriman', 'Pembayaran'];

export function CheckoutSteps({ current }: { current: 1 | 2 | 3 }): ReactNode {
  return (
    <ol aria-label="Tahapan checkout" className="mb-6 grid grid-cols-3 gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-3 sm:gap-4 sm:p-4">
      {STEPS.map((label, index) => {
        const step = index + 1;
        const reached = step <= current;
        return (
          <li key={label} aria-current={step === current ? 'step' : undefined} className="flex min-w-0 items-center gap-2">
            <span className={`grid h-8 w-8 flex-shrink-0 place-items-center rounded-full text-xs font-bold ${reached ? 'bg-[var(--color-brand-600)] text-white' : 'bg-[var(--color-surface)] text-[var(--color-text-muted)]'}`}>
              {step < current ? <Check className="h-4 w-4" aria-hidden /> : step}
            </span>
            <span className={`truncate text-xs sm:text-sm ${step === current ? 'font-semibold text-[var(--color-brand-800)]' : 'text-[var(--color-text-secondary)]'}`}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}
