import { NextResponse } from 'next/server';

import { getCurrentUser } from '@/lib/auth/session';
import { searchDomesticDestinations } from '@/lib/shipping/rajaongkir';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') ?? '').trim().slice(0, 80);
  if (q.length < 2) {
    return NextResponse.json({ results: [] });
  }

  try {
    const data = await searchDomesticDestinations(q);
    return NextResponse.json(data);
  } catch (err) {
    console.error('[rajaongkir] destination search failed', err);
    return NextResponse.json(
      { error: 'Gagal mencari lokasi tujuan RajaOngkir. Coba lagi.' },
      { status: 502 },
    );
  }
}

