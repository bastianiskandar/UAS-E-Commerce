import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

/**
 * Coopera server beacon. Used by the laptop launcher (waits for the server to
 * be ready) and the Android app (looks for the laptop server on the Wi-Fi
 * network). CORS is open because the APK setup page is loaded from a local
 * file, not from this origin.
 */
export function GET(): NextResponse {
  return NextResponse.json(
    { ok: true, app: 'coopera' },
    { headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' } },
  );
}
