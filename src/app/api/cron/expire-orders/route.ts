import { createHash, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';

import { housekeeping } from '@/lib/orders/queries';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const digest = (value: string): Buffer => createHash('sha256').update(value).digest();

/** Vercel Cron calls this endpoint with Authorization: Bearer <CRON_SECRET>. */
export async function GET(request: Request): Promise<NextResponse> {
  const secret = process.env.CRON_SECRET?.trim();
  const authorization = request.headers.get('authorization') ?? '';
  if (!secret || !timingSafeEqual(digest(authorization), digest(`Bearer ${secret}`))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    await housekeeping();
    return NextResponse.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[cron] order housekeeping failed', error);
    return NextResponse.json({ error: 'Housekeeping failed' }, { status: 500 });
  }
}
