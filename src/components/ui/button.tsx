import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

import { cn } from '@/lib/utils';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-[var(--color-brand-600)] text-white hover:bg-[var(--color-brand-700)] shadow-[0_4px_14px_-4px_rgba(58,122,58,0.55)]',
  secondary: 'bg-[var(--color-brand-50)] text-[var(--color-brand-800)] hover:bg-[var(--color-brand-100)]',
  outline:
    'border border-[var(--color-border-strong)] bg-[var(--color-surface-card)] text-[var(--color-text-primary)] hover:border-[var(--color-brand-400)] hover:bg-[var(--color-brand-50)]',
  ghost: 'text-[var(--color-text-secondary)] hover:bg-[var(--color-brand-50)] hover:text-[var(--color-brand-800)]',
  danger: 'bg-[var(--color-danger-400)] text-white hover:bg-[#b91c1c]',
};

const SIZES: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm gap-1.5 rounded-lg',
  md: 'h-11 px-4 text-[15px] gap-2 rounded-xl',
  lg: 'h-12 px-6 text-base gap-2 rounded-xl',
};

const BASE =
  'inline-flex items-center justify-center font-semibold transition-colors duration-150 cursor-pointer ' +
  'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--color-brand-200)] ' +
  'disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap';

export function buttonClass(variant: Variant = 'primary', size: Size = 'md', className?: string): string {
  return cn(BASE, VARIANTS[variant], SIZES[size], className);
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ComponentProps<'button'> & { variant?: Variant; size?: Size }): ReactNode {
  return <button type={type} className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }): ReactNode {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}
