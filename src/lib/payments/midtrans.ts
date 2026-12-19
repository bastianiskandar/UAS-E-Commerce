import 'server-only';

import { createHash, timingSafeEqual } from 'node:crypto';

/**
 * Minimal Midtrans client (Snap + Core status API) over fetch, so there is no
 * extra SDK to bundle. Keys come from the server environment at runtime; the
 * server key never reaches the browser.
 */

export interface MidtransConfig {
  serverKey: string;
  clientKey: string;
  signatureSecretKey: string;
  isProduction: boolean;
  snapJsUrl: string;
}

export function midtransConfig(): MidtransConfig | null {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim() ?? '';
  const clientKey = process.env.MIDTRANS_CLIENT_KEY?.trim() ?? '';
  if (!serverKey || !clientKey) return null;
  const isProduction = process.env.MIDTRANS_IS_PRODUCTION === '1';
  return {
    serverKey,
    clientKey,
    // Older Midtrans accounts used the server key for notification signatures.
    signatureSecretKey: process.env.MIDTRANS_SIGNATURE_SECRET_KEY?.trim() || serverKey,
    isProduction,
    snapJsUrl: isProduction ? 'https://app.midtrans.com/snap/snap.js' : 'https://app.sandbox.midtrans.com/snap/snap.js',
  };
}

const snapBase = (c: MidtransConfig): string => (c.isProduction ? 'https://app.midtrans.com' : 'https://app.sandbox.midtrans.com');
const apiBase = (c: MidtransConfig): string => (c.isProduction ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com');
const authHeader = (c: MidtransConfig): string => `Basic ${Buffer.from(`${c.serverKey}:`).toString('base64')}`;

export interface SnapItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export interface SnapRequest {
  orderId: string;
  grossAmount: number;
  items: SnapItem[];
  customer: { name: string; phone: string; email?: string | null };
  expiryMinutes: number;
  finishUrl: string;
  enabledPayments?: string[];
}

export async function createSnapTransaction(c: MidtransConfig, req: SnapRequest): Promise<{ token: string; redirectUrl: string }> {
  const itemsTotal = req.items.reduce((s, i) => s + i.price * i.quantity, 0);
  if (itemsTotal !== req.grossAmount) throw new Error(`Snap item total ${itemsTotal} does not match gross amount ${req.grossAmount}`);

  const res = await fetch(`${snapBase(c)}/snap/v1/transactions`, {
    method: 'POST',
    headers: { Authorization: authHeader(c), 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      ...(req.enabledPayments && { enabled_payments: req.enabledPayments }),
      transaction_details: { order_id: req.orderId, gross_amount: req.grossAmount },
      item_details: req.items.map((i) => ({ ...i, name: i.name.slice(0, 50) })),
      customer_details: {
        first_name: req.customer.name.slice(0, 50),
        phone: req.customer.phone,
        ...(req.customer.email && { email: req.customer.email }),
      },
      expiry: { unit: 'minute', duration: Math.max(5, Math.floor(req.expiryMinutes)) },
      callbacks: { finish: req.finishUrl },
    }),
    signal: AbortSignal.timeout(20_000),
  });
  const body = (await res.json().catch(() => ({}))) as { token?: string; redirect_url?: string; error_messages?: string[] };
  if (!res.ok || !body.token) {
    throw new Error(`Midtrans Snap ${res.status}: ${(body.error_messages ?? []).join('; ') || 'no token'}`);
  }
  return { token: body.token, redirectUrl: body.redirect_url ?? '' };
}

/** Fields of a Midtrans transaction status (API response or HTTP notification). */
export interface MidtransStatus {
  order_id: string;
  status_code: string;
  gross_amount: string;
  transaction_status: string;
  fraud_status?: string;
  payment_type?: string;
  signature_key?: string;
  transaction_time?: string;
  settlement_time?: string;
}

/** Current status straight from Midtrans; null when the buyer has not picked a payment method yet. */
export async function getTransactionStatus(c: MidtransConfig, orderId: string): Promise<MidtransStatus | null> {
  const res = await fetch(`${apiBase(c)}/v2/${encodeURIComponent(orderId)}/status`, {
    headers: { Authorization: authHeader(c), Accept: 'application/json' },
    signal: AbortSignal.timeout(15_000),
    cache: 'no-store',
  });
  const body = (await res.json().catch(() => null)) as MidtransStatus | null;
  if (!body || body.status_code === '404') return null;
  if (!res.ok || !body.transaction_status) throw new Error(`Midtrans status ${res.status} for ${orderId}`);
  return body;
}

/** signature_key = SHA512(order_id + status_code + gross_amount + signature secret key). */
export function isValidSignature(c: MidtransConfig, n: MidtransStatus): boolean {
  if (!n.signature_key) return false;
  const expected = createHash('sha512').update(`${n.order_id}${n.status_code}${n.gross_amount}${c.signatureSecretKey}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(n.signature_key);
  return a.length === b.length && timingSafeEqual(a, b);
}

export type PaymentOutcome = 'paid' | 'pending' | 'failed' | 'expired' | 'cancelled' | 'refunded';

export function outcomeOf(s: Pick<MidtransStatus, 'transaction_status' | 'fraud_status'>): PaymentOutcome {
  switch (s.transaction_status) {
    case 'settlement':
      return 'paid';
    case 'capture':
      // Card payments: only "accept" is safe to fulfil; "challenge" waits for review.
      return s.fraud_status === 'accept' ? 'paid' : s.fraud_status === 'deny' ? 'failed' : 'pending';
    case 'pending':
      return 'pending';
    case 'expire':
      return 'expired';
    case 'cancel':
      return 'cancelled';
    case 'refund':
      return 'refunded';
    default:
      return 'failed'; // deny, failure, partial_refund handled manually
  }
}

export function amountOf(s: Pick<MidtransStatus, 'gross_amount'>): number {
  return Math.round(Number.parseFloat(s.gross_amount));
}
