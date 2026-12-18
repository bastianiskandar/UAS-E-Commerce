import type { ReactNode } from 'react';

import { HarvestArtwork } from '@/components/shop/harvest-artwork';
import { statusLabel, STATUS_TONE, type Fulfillment, type OrderStatus, type Tone } from '@/lib/orders/status';
import { cn } from '@/lib/utils';

const TONES: Record<Tone, string> = {
  amber: 'bg-[var(--color-amber-100)] text-[#92400e]',
  blue: 'bg-[#dbeafe] text-[#1e40af]',
  brand: 'bg-[var(--color-brand-50)] text-[var(--color-brand-800)]',
  green: 'bg-[#dcfce7] text-[#166534]',
  gray: 'bg-[#f1f1ee] text-[var(--color-text-secondary)]',
  red: 'bg-[var(--color-danger-100)] text-[#991b1b]',
};

export function Badge({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }): ReactNode {
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', TONES[tone], className)}>
      {children}
    </span>
  );
}

export function StatusBadge({ status, fulfillment }: { status: OrderStatus; fulfillment?: Fulfillment }): ReactNode {
  return <Badge tone={STATUS_TONE[status]}>{statusLabel(status, fulfillment)}</Badge>;
}

export function Card({ children, className }: { children: ReactNode; className?: string }): ReactNode {
  return <div className={cn('rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)]', className)}>{children}</div>;
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: string; title: string; description?: ReactNode; actions?: ReactNode }): ReactNode {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-brand-600)]">{eyebrow}</p>}
        <h1 className="mt-1 font-display text-[1.9rem] leading-tight tracking-tight text-[var(--color-text-primary)]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-[15px] text-[var(--color-text-secondary)]">{description}</p>}
      </div>
      {actions && <div className="flex flex-shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }): ReactNode {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface-card)] px-6 py-12 text-center">
      {icon && <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[var(--color-brand-50)] text-[var(--color-brand-600)]">{icon}</div>}
      <p className="font-semibold text-[var(--color-text-primary)]">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-[var(--color-text-secondary)]">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Uploaded photo, or a local product photograph when none has been uploaded. */
export function ProductImage({ name, imagePath, className }: { name: string; imagePath: string | null; className?: string }): ReactNode {
  if (imagePath) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={`/uploads/${imagePath}`} alt={name} className={cn('h-full w-full object-cover', className)} loading="lazy" />;
  }
  return (
    <div className={cn('h-full w-full', className)}>
      <HarvestArtwork name={name} />
    </div>
  );
}

export function StatCard({ label, value, hint, icon, tone = 'brand' }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: Tone }): ReactNode {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-[var(--color-text-secondary)]">{label}</p>
        {icon && <span className={cn('grid h-8 w-8 place-items-center rounded-lg', TONES[tone])}>{icon}</span>}
      </div>
      <p className="mt-2 font-display text-[2rem] leading-none text-[var(--color-text-primary)]">{value}</p>
      {hint && <p className="mt-1.5 text-xs text-[var(--color-text-muted)]">{hint}</p>}
    </Card>
  );
}
