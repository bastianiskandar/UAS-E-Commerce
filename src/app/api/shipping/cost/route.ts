import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getCurrentUser } from '@/lib/auth/session';
import { getCart } from '@/lib/cart';
import { calculateDomesticShipping, estimateCartWeightGrams } from '@/lib/shipping/rajaongkir';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const bodySchema = z.object({
  destinationId: z.string().trim().min(1).max(40),
});

export async function POST(request: Request): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
  }

  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'ID tujuan tidak valid.' }, { status: 400 });
  }

  const lines = await getCart(user.id);
  const weightGrams = lines.length
    ? estimateCartWeightGrams(lines.map((l) => ({ unit: l.unit, quantity: l.quantity })))
    : 1000;

  try {
    const quote = await calculateDomesticShipping(parsed.data.destinationId, weightGrams);
    return NextResponse.json(quote);
  } catch (err) {
    console.error('[rajaongkir] calculate cost failed', err);
    return NextResponse.json(
      { error: 'Gagal menghitung ongkos kirim RajaOngkir. Coba lagi.' },
      { status: 502 },
    );
  }
}

