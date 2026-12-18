import { NextResponse } from 'next/server';

import { ORDER_CODE } from '@/lib/actions';
import { getCurrentUser } from '@/lib/auth/session';
import { getOrderDetail } from '@/lib/orders/queries';
import { trackDomesticWaybill } from '@/lib/shipping/rajaongkir';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ code: string }> };

function courierCode(label: string | null): string | null {
  const name = (label ?? '').split(/[·(]/, 1)[0]?.trim().toLowerCase() ?? '';
  if (name.includes('sicepat')) return 'sicepat';
  if (name.includes('j&t') || name.includes('jnt')) return 'jnt';
  if (name.startsWith('jne')) return 'jne';
  if (name.includes('pos')) return 'pos';
  if (name.includes('tiki')) return 'tiki';
  return null;
}

export async function GET(_request: Request, { params }: RouteContext): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });

  const { code } = await params;
  if (!ORDER_CODE.test(code)) return NextResponse.json({ error: 'Nomor pesanan tidak valid.' }, { status: 400 });

  const order = await getOrderDetail(code);
  if (!order || order.userId !== user.id) return NextResponse.json({ error: 'Pesanan tidak ditemukan.' }, { status: 404 });
  if (order.fulfillment !== 'delivery' || !['shipped', 'completed'].includes(order.status) || !order.trackingNumber) {
    return NextResponse.json({ error: 'Nomor resi belum tersedia untuk dilacak.' }, { status: 409 });
  }

  const courier = courierCode(order.courier);
  if (!courier) return NextResponse.json({ error: 'Kurir pada pesanan ini belum didukung untuk pelacakan RajaOngkir.' }, { status: 422 });
  const phoneDigits = order.recipientPhone.replace(/\D/g, '');
  if (phoneDigits.length < 5) return NextResponse.json({ error: 'Nomor HP penerima tidak cukup untuk validasi resi.' }, { status: 422 });

  try {
    const tracking = await trackDomesticWaybill({
      awb: order.trackingNumber,
      courier,
      lastPhoneDigits: phoneDigits.slice(-5),
    });
    return NextResponse.json(tracking, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[rajaongkir] tracking failed', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Gagal mengambil pelacakan dari RajaOngkir.' },
      { status: 502 },
    );
  }
}
