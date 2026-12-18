'use client';

import { CircleAlert, CircleCheck, Eye, EyeOff, Info, LoaderCircle } from 'lucide-react';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';

import { buttonClass } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatPhoneInput } from '@/lib/utils/phone';

export const inputClass =
  'w-full rounded-xl border bg-[var(--color-surface-card)] px-3.5 py-2.5 text-[15px] text-[var(--color-text-primary)] ' +
  'placeholder:text-[var(--color-text-muted)] border-[var(--color-border)] outline-none transition-colors duration-150 ' +
  'focus:border-[var(--color-brand-400)] focus:ring-4 focus:ring-[var(--color-brand-100)] disabled:opacity-60 ' +
  'aria-[invalid=true]:border-[var(--color-danger-400)]';

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  error?: string | undefined;
  hint?: ReactNode;
  children: ReactNode;
  className?: string | undefined;
}): ReactNode {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-[var(--color-text-secondary)]">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="mt-1.5 text-xs font-medium text-[var(--color-danger-400)]">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-[var(--color-text-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

type InputProps = Omit<ComponentProps<'input'>, 'id' | 'name'> & {
  name: string;
  label: string;
  error?: string | undefined;
  hint?: ReactNode;
  wrapperClassName?: string;
};

export function TextInput({ name, label, error, hint, wrapperClassName, className, ...props }: InputProps): ReactNode {
  return (
    <Field label={label} htmlFor={name} error={error} hint={hint} className={wrapperClassName}>
      <input
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        className={cn(inputClass, className)}
        {...props}
      />
    </Field>
  );
}

export function PhoneInput({ name, label, error, hint, wrapperClassName, defaultValue, ...props }: InputProps): ReactNode {
  const [value, setValue] = useState(typeof defaultValue === 'string' ? formatPhoneInput(defaultValue) : '');
  return (
    <Field label={label} htmlFor={name} error={error} hint={hint} className={wrapperClassName}>
      <input
        id={name}
        name={name}
        type="tel"
        inputMode="numeric"
        autoComplete="tel"
        placeholder="0812-3456-7890"
        value={value}
        onChange={(e) => setValue(formatPhoneInput(e.target.value))}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        className={inputClass}
        {...props}
      />
    </Field>
  );
}

export function PasswordInput({ name, label, error, hint, wrapperClassName, ...props }: InputProps): ReactNode {
  const [show, setShow] = useState(false);
  return (
    <Field label={label} htmlFor={name} error={error} hint={hint} className={wrapperClassName}>
      <div className="relative">
        <input
          id={name}
          name={name}
          type={show ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${name}-error` : undefined}
          className={cn(inputClass, 'pr-11')}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? 'Sembunyikan password' : 'Tampilkan password'}
          className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-brand-50)] hover:text-[var(--color-text-secondary)]"
        >
          {show ? <EyeOff className="h-[18px] w-[18px]" aria-hidden /> : <Eye className="h-[18px] w-[18px]" aria-hidden />}
        </button>
      </div>
    </Field>
  );
}

export function TextArea({
  name,
  label,
  error,
  hint,
  wrapperClassName,
  className,
  ...props
}: Omit<ComponentProps<'textarea'>, 'id' | 'name'> & {
  name: string;
  label: string;
  error?: string | undefined;
  hint?: ReactNode;
  wrapperClassName?: string;
}): ReactNode {
  return (
    <Field label={label} htmlFor={name} error={error} hint={hint} className={wrapperClassName}>
      <textarea
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        className={cn(inputClass, 'min-h-[88px] resize-y', className)}
        {...props}
      />
    </Field>
  );
}

export function Select({
  name,
  label,
  error,
  hint,
  wrapperClassName,
  children,
  className,
  ...props
}: Omit<ComponentProps<'select'>, 'id' | 'name'> & {
  name: string;
  label: string;
  error?: string | undefined;
  hint?: ReactNode;
  wrapperClassName?: string;
}): ReactNode {
  return (
    <Field label={label} htmlFor={name} error={error} hint={hint} className={wrapperClassName}>
      <select id={name} name={name} aria-invalid={error ? true : undefined} className={cn(inputClass, 'cursor-pointer', className)} {...props}>
        {children}
      </select>
    </Field>
  );
}

/** Submit button that shows a spinner while its form's server action runs. */
export function SubmitButton({
  children,
  pendingText,
  variant = 'primary',
  size = 'md',
  className,
  disabled,
}: {
  children: ReactNode;
  pendingText?: string;
  variant?: Parameters<typeof buttonClass>[0];
  size?: Parameters<typeof buttonClass>[1];
  className?: string;
  disabled?: boolean;
}): ReactNode {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending || disabled} className={buttonClass(variant, size, className)}>
      {pending && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden />}
      {pending && pendingText ? pendingText : children}
    </button>
  );
}

export function Alert({ tone, children, className }: { tone: 'error' | 'info' | 'success' | 'warning'; children: ReactNode; className?: string }): ReactNode {
  const styles = {
    error: 'bg-[var(--color-danger-100)] text-[#991b1b] border-[#fecaca]',
    info: 'bg-[var(--color-brand-50)] text-[var(--color-brand-800)] border-[var(--color-brand-100)]',
    success: 'bg-[#dcfce7] text-[#166534] border-[#bbf7d0]',
    warning: 'bg-[var(--color-amber-100)] text-[#92400e] border-[#fde68a]',
  }[tone];
  const Icon = tone === 'success' ? CircleCheck : tone === 'info' ? Info : CircleAlert;
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={cn('flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm', styles, className)}>
      <Icon className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
