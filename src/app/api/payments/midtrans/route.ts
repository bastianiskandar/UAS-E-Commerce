import { NextResponse } from 'next/server';

import { getTransactionStatus, isValidSignature, midtransConfig, type MidtransStatus } from '@/lib/payments/midtrans';
import { applyMidtransStatus } from '@/lib/payments/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Midtrans HTTP notification (Settings > Configuration > Payment Notification URL:
 * https://<your-domain>/api/payments/midtrans). Only reachable when the store is
 * online; on a laptop the order page re-checks the status instead.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const config = midtransConfig();
  if (!config) return NextResponse.json({ error: 'not configured' }, { status: 503 });

  const text = await request.text();
  if (text.length > 20_000) return NextResponse.json({ error: 'too large' }, { status: 413 });
  let notification: MidtransStatus;
  try {
    notification = JSON.parse(text) as MidtransStatus;
  } catch {
    return NextResponse.json({ error: 'bad request' }, { status: 400 });
  }
  if (!notification.order_id || !isValidSignature(config, notification)) {
    return NextResponse.json({ error: 'invalid signature' }, { status: 401 });
  }

  try {
    // Act on what Midtrans reports now rather than on the pushed body alone.
    const fresh = await getTransactionStatus(config, notification.order_id);
    await applyMidtransStatus(fresh ?? notification);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('[midtrans] notification failed', notification.order_id, err);
    // A non-2xx answer makes Midtrans retry later.
    return NextResponse.json({ error: 'retry' }, { status: 500 });
  }
}
