import 'server-only';

import { headers } from 'next/headers';

import { OrderError } from '@/lib/orders/service';

/** Turns any thrown error into a message safe to show; unexpected errors are logged, not leaked. */
export function errorMessage(err: unknown, context: string): string {
  if (err instanceof OrderError) return err.message;
  console.error(`[${context}]`, err);
  return 'Terjadi kesalahan. Silakan coba lagi.';
}

/** Only same-site relative paths, so `?next=` cannot send people to another website. */
export function safeNext(value: FormDataEntryValue | string | null | undefined, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback;
  return value;
}

export const ORDER_CODE = /^[A-Z]{2,5}-\d{6}-[A-Z0-9]{4}$/;

export function assertOrderCode(code: unknown): string {
  if (typeof code !== 'string' || !ORDER_CODE.test(code)) throw new OrderError('Kode pesanan tidak valid.');
  return code;
}

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function assertUuid(value: unknown, what = 'Data'): string {
  if (typeof value !== 'string' || !UUID.test(value)) throw new OrderError(`${what} tidak valid.`);
  return value;
}

/** The address the buyer used (laptop or Wi-Fi IP), for payment return links. */
export async function requestOrigin(): Promise<string> {
  const h = await headers();
  const proto = h.get('x-forwarded-proto') ?? 'http';
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  return `${proto}://${host}`;
}
