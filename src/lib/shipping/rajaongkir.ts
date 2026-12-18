import 'server-only';

/**
 * RajaOngkir V2 (Komerce) shipping client with server-side quote verification
 * and an explicit simulation fallback for local demos without API keys.
 */

const RAJAONGKIR_V2_BASE = 'https://rajaongkir.komerce.id/api/v1';

export interface RajaOngkirConfig {
  apiKey: string;
  originId: string;
  originLabel: string;
  couriers: string;
}

export interface ShippingDestination {
  id: string;
  label: string;
  subdistrict: string;
  district: string;
  city: string;
  province: string;
  zipCode: string;
}

export interface ShippingOption {
  courierCode: string;
  courierName: string;
  service: string;
  description: string;
  cost: number;
  etd: string;
  optionKey: string;
}

export type ShippingMode = 'rajaongkir' | 'simulation' | 'flat';

export interface WaybillTracking {
  status: string;
  delivered: boolean;
  courier: string;
  waybillNumber: string;
  origin: string;
  destination: string;
  manifest: Array<{ description: string; date: string; time: string; city: string }>;
}

export function rajaOngkirConfig(): RajaOngkirConfig | null {
  const apiKey = process.env.RAJAONGKIR_API_KEY?.trim() ?? '';
  if (!apiKey) return null;
  return {
    apiKey,
    originId: process.env.RAJAONGKIR_ORIGIN_ID?.trim() || '17471',
    originLabel: process.env.RAJAONGKIR_ORIGIN_LABEL?.trim() || 'Kota Serang, Banten (Gudang Koperasi)',
    couriers: (process.env.RAJAONGKIR_COURIERS?.trim() || 'jne:pos:tiki:jnt:sicepat').replace(/,/g, ':'),
  };
}

export function shippingMode(): ShippingMode {
  if (rajaOngkirConfig()) return 'rajaongkir';
  if (process.env.RAJAONGKIR_SIMULATION !== '0') return 'simulation';
  return 'flat';
}

export function shippingOriginLabel(): string {
  return process.env.RAJAONGKIR_ORIGIN_LABEL?.trim() || 'Kota Serang, Banten (Gudang Koperasi)';
}

/** Fetches live tracking data for an AWB from RajaOngkir Komerce V2. */
export async function trackDomesticWaybill(params: {
  awb: string;
  courier: string;
  lastPhoneDigits: string;
}): Promise<WaybillTracking> {
  const config = rajaOngkirConfig();
  if (!config) throw new Error('Pelacakan langsung memerlukan RAJAONGKIR_API_KEY.');

  const url = new URL(`${RAJAONGKIR_V2_BASE}/track/waybill`);
  url.searchParams.set('awb', params.awb);
  url.searchParams.set('courier', params.courier);
  const form = new URLSearchParams({ last_phone_number: params.lastPhoneDigits });
  const res = await fetch(url, {
    method: 'POST',
    headers: { key: config.apiKey, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: form.toString(),
    signal: AbortSignal.timeout(15_000),
    cache: 'no-store',
  });

  const body = (await res.json().catch(() => ({}))) as {
    meta?: { code?: number; message?: string; status?: boolean | string };
    data?: {
      delivered?: boolean;
      summary?: { courier_name?: string; waybill_number?: string; origin?: string; destination?: string; status?: string };
      manifest?: Array<{ manifest_description?: string; manifest_date?: string; manifest_time?: string; city_name?: string }>;
    } | null;
  };
  if (!res.ok || !body.data || body.meta?.status === false || body.meta?.status === 'false') {
    throw new Error(body.meta?.message || `RajaOngkir tracking error (${res.status})`);
  }

  const summary = body.data.summary ?? {};
  return {
    status: summary.status || (body.data.delivered ? 'Terkirim' : 'Dalam pengiriman'),
    delivered: Boolean(body.data.delivered),
    courier: summary.courier_name || params.courier.toUpperCase(),
    waybillNumber: summary.waybill_number || params.awb,
    origin: summary.origin || '-',
    destination: summary.destination || '-',
    manifest: (body.data.manifest ?? []).map((event) => ({
      description: event.manifest_description || 'Pembaruan pengiriman',
      date: event.manifest_date || '',
      time: event.manifest_time || '',
      city: event.city_name || '',
    })),
  };
}

/** Estimates total shipment weight in grams from cart lines (minimum 1000g). */
export function estimateCartWeightGrams(lines: Array<{ unit: string; quantity: number }>): number {
  let total = 0;
  for (const line of lines) {
    const u = line.unit.toLowerCase();
    let unitGrams = 1000;
    const kgMatch = u.match(/(\d+(?:[.,]\d+)?)\s*kg/);
    const gMatch = u.match(/(\d+(?:[.,]\d+)?)\s*(?:g|gram)\b/);
    const mlMatch = u.match(/(\d+(?:[.,]\d+)?)\s*(?:ml|l)\b/);
    if (kgMatch?.[1]) {
      unitGrams = Math.round(Number(kgMatch[1].replace(',', '.')) * 1000);
    } else if (gMatch?.[1]) {
      unitGrams = Math.round(Number(gMatch[1].replace(',', '.')));
    } else if (mlMatch?.[1]) {
      const raw = Number(mlMatch[1].replace(',', '.'));
      unitGrams = u.includes('ml') ? Math.round(raw) : Math.round(raw * 1000);
    } else if (u.includes('ikat')) {
      unitGrams = 250;
    } else if (u.includes('sisir')) {
      unitGrams = 1200;
    }
    total += Math.max(100, unitGrams) * line.quantity;
  }
  return Math.max(1000, total);
}

const SIMULATED_DESTINATIONS: Array<ShippingDestination & { zoneMultiplier: number }> = [
  { id: '17471', label: 'Serang, Kota Serang, Banten 42111', subdistrict: 'Serang', district: 'Serang', city: 'Kota Serang', province: 'Banten', zipCode: '42111', zoneMultiplier: 1.0 },
  { id: '17472', label: 'Cipocok Jaya, Kota Serang, Banten 42121', subdistrict: 'Cipocok Jaya', district: 'Cipocok Jaya', city: 'Kota Serang', province: 'Banten', zipCode: '42121', zoneMultiplier: 1.0 },
  { id: '17473', label: 'Ciruas, Kab. Serang, Banten 42182', subdistrict: 'Ciruas', district: 'Ciruas', city: 'Kab. Serang', province: 'Banten', zipCode: '42182', zoneMultiplier: 1.0 },
  { id: '17480', label: 'Cilegon, Kota Cilegon, Banten 42411', subdistrict: 'Cilegon', district: 'Cilegon', city: 'Kota Cilegon', province: 'Banten', zipCode: '42411', zoneMultiplier: 1.1 },
  { id: '17501', label: 'Karawaci, Kota Tangerang, Banten 15115', subdistrict: 'Karawaci', district: 'Karawaci', city: 'Kota Tangerang', province: 'Banten', zipCode: '15115', zoneMultiplier: 1.2 },
  { id: '17520', label: 'Serpong, Kota Tangerang Selatan, Banten 15310', subdistrict: 'Serpong', district: 'Serpong', city: 'Kota Tangerang Selatan', province: 'Banten', zipCode: '15310', zoneMultiplier: 1.25 },
  { id: '15101', label: 'Gambir, Jakarta Pusat, DKI Jakarta 10110', subdistrict: 'Gambir', district: 'Gambir', city: 'Jakarta Pusat', province: 'DKI Jakarta', zipCode: '10110', zoneMultiplier: 1.3 },
  { id: '15201', label: 'Kebayoran Baru, Jakarta Selatan, DKI Jakarta 12110', subdistrict: 'Kebayoran Baru', district: 'Kebayoran Baru', city: 'Jakarta Selatan', province: 'DKI Jakarta', zipCode: '12110', zoneMultiplier: 1.3 },
  { id: '15301', label: 'Cengkareng, Jakarta Barat, DKI Jakarta 11730', subdistrict: 'Cengkareng', district: 'Cengkareng', city: 'Jakarta Barat', province: 'DKI Jakarta', zipCode: '11730', zoneMultiplier: 1.3 },
  { id: '16110', label: 'Bogor Tengah, Kota Bogor, Jawa Barat 16121', subdistrict: 'Bogor Tengah', district: 'Bogor Tengah', city: 'Kota Bogor', province: 'Jawa Barat', zipCode: '16121', zoneMultiplier: 1.4 },
  { id: '16411', label: 'Beji, Kota Depok, Jawa Barat 16421', subdistrict: 'Beji', district: 'Beji', city: 'Kota Depok', province: 'Jawa Barat', zipCode: '16421', zoneMultiplier: 1.35 },
  { id: '17111', label: 'Bekasi Selatan, Kota Bekasi, Jawa Barat 17141', subdistrict: 'Bekasi Selatan', district: 'Bekasi Selatan', city: 'Kota Bekasi', province: 'Jawa Barat', zipCode: '17141', zoneMultiplier: 1.35 },
  { id: '40111', label: 'Coblong, Kota Bandung, Jawa Barat 40132', subdistrict: 'Coblong', district: 'Coblong', city: 'Kota Bandung', province: 'Jawa Barat', zipCode: '40132', zoneMultiplier: 1.6 },
  { id: '50131', label: 'Semarang Tengah, Kota Semarang, Jawa Tengah 50132', subdistrict: 'Semarang Tengah', district: 'Semarang Tengah', city: 'Kota Semarang', province: 'Jawa Tengah', zipCode: '50132', zoneMultiplier: 2.1 },
  { id: '55111', label: 'Gondokusuman, Kota Yogyakarta, DI Yogyakarta 55221', subdistrict: 'Gondokusuman', district: 'Gondokusuman', city: 'Kota Yogyakarta', province: 'DI Yogyakarta', zipCode: '55221', zoneMultiplier: 2.2 },
  { id: '60111', label: 'Gubeng, Kota Surabaya, Jawa Timur 60281', subdistrict: 'Gubeng', district: 'Gubeng', city: 'Kota Surabaya', province: 'Jawa Timur', zipCode: '60281', zoneMultiplier: 2.5 },
  { id: '80111', label: 'Denpasar Barat, Kota Denpasar, Bali 80112', subdistrict: 'Denpasar Barat', district: 'Denpasar Barat', city: 'Kota Denpasar', province: 'Bali', zipCode: '80112', zoneMultiplier: 3.1 },
  { id: '20111', label: 'Medan Kota, Kota Medan, Sumatera Utara 20212', subdistrict: 'Medan Kota', district: 'Medan Kota', city: 'Kota Medan', province: 'Sumatera Utara', zipCode: '20212', zoneMultiplier: 3.4 },
];

function simulatedOptions(destinationId: string, weightGrams: number): ShippingOption[] {
  const dest = SIMULATED_DESTINATIONS.find((d) => d.id === destinationId);
  const mult = dest?.zoneMultiplier ?? 1.5;
  const kg = Math.max(1, Math.ceil(weightGrams / 1000));
  const roundTo500 = (n: number): number => Math.ceil(n / 500) * 500;

  const catalog = [
    { courierCode: 'jne', courierName: 'JNE', service: 'REG', description: 'Layanan Reguler', base: 9000, etd: mult <= 1.3 ? '1-2 hari' : '2-3 hari' },
    { courierCode: 'jne', courierName: 'JNE', service: 'YES', description: 'Yakin Esok Sampai', base: 18000, etd: '1 hari' },
    { courierCode: 'sicepat', courierName: 'SiCepat', service: 'REG', description: 'Layanan Reguler', base: 8500, etd: mult <= 1.3 ? '1-2 hari' : '2-3 hari' },
    { courierCode: 'jnt', courierName: 'J&T Express', service: 'EZ', description: 'Reguler Express', base: 9500, etd: mult <= 1.3 ? '1-2 hari' : '2-4 hari' },
    { courierCode: 'pos', courierName: 'POS Indonesia', service: 'Pos Reguler', description: 'Paket Kilat Khusus', base: 8000, etd: mult <= 1.3 ? '2 hari' : '3-4 hari' },
    { courierCode: 'tiki', courierName: 'TIKI', service: 'REG', description: 'Reguler Service', base: 10000, etd: mult <= 1.3 ? '1-2 hari' : '2-3 hari' },
  ];

  return catalog.map((c) => ({
    courierCode: c.courierCode,
    courierName: c.courierName,
    service: c.service,
    description: c.description,
    cost: roundTo500(c.base * mult * kg),
    etd: c.etd,
    optionKey: `${c.courierCode}:${c.service}`,
  }));
}

interface KomerceDestRow {
  id?: number | string;
  label?: string;
  subdistrict_name?: string;
  district_name?: string;
  city_name?: string;
  province_name?: string;
  zip_code?: string;
}

interface KomerceCostRow {
  name?: string;
  code?: string;
  service?: string;
  description?: string;
  cost?: number;
  etd?: string;
}

export async function searchDomesticDestinations(query: string): Promise<{ mode: ShippingMode; results: ShippingDestination[] }> {
  const clean = query.trim();
  const mode = shippingMode();
  if (clean.length < 2) return { mode, results: [] };

  if (mode === 'simulation') {
    const q = clean.toLowerCase();
    const results = SIMULATED_DESTINATIONS.filter((d) => d.label.toLowerCase().includes(q)).slice(0, 12);
    return { mode, results };
  }

  const config = rajaOngkirConfig();
  if (!config) return { mode: 'flat', results: [] };

  const url = `${RAJAONGKIR_V2_BASE}/destination/domestic-destination?search=${encodeURIComponent(clean)}&limit=12&offset=0`;
  const res = await fetch(url, {
    headers: { key: config.apiKey, Accept: 'application/json' },
    signal: AbortSignal.timeout(12_000),
    cache: 'no-store',
  });
  const body = (await res.json().catch(() => ({}))) as { data?: KomerceDestRow[]; meta?: { message?: string } };
  if (!res.ok) {
    throw new Error(body.meta?.message || `RajaOngkir destination error (${res.status})`);
  }

  const results: ShippingDestination[] = (body.data ?? [])
    .filter((r) => r.id != null)
    .map((r) => {
      const sub = r.subdistrict_name ?? '';
      const dist = r.district_name ?? '';
      const city = r.city_name ?? '';
      const prov = r.province_name ?? '';
      const zip = r.zip_code ?? '';
      const fallbackLabel = [sub, dist, city, prov, zip].filter(Boolean).join(', ');
      return {
        id: String(r.id),
        label: r.label || fallbackLabel,
        subdistrict: sub,
        district: dist,
        city,
        province: prov,
        zipCode: zip,
      };
    });

  return { mode, results };
}

export async function calculateDomesticShipping(
  destinationId: string,
  weightGrams: number,
): Promise<{ mode: ShippingMode; originLabel: string; weightGrams: number; options: ShippingOption[] }> {
  const mode = shippingMode();
  const originLabel = shippingOriginLabel();
  const safeWeight = Math.max(1000, Math.round(weightGrams));

  if (mode === 'simulation') {
    return {
      mode,
      originLabel,
      weightGrams: safeWeight,
      options: simulatedOptions(destinationId, safeWeight),
    };
  }

  const config = rajaOngkirConfig();
  if (!config) {
    return { mode: 'flat', originLabel, weightGrams: safeWeight, options: [] };
  }

  const form = new URLSearchParams({
    origin: config.originId,
    destination: destinationId,
    weight: String(safeWeight),
    courier: config.couriers,
    price: 'lowest',
  });

  const res = await fetch(`${RAJAONGKIR_V2_BASE}/calculate/domestic-cost`, {
    method: 'POST',
    headers: {
      key: config.apiKey,
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: form.toString(),
    signal: AbortSignal.timeout(15_000),
    cache: 'no-store',
  });

  const body = (await res.json().catch(() => ({}))) as { data?: KomerceCostRow[]; meta?: { message?: string } };
  if (!res.ok) {
    throw new Error(body.meta?.message || `RajaOngkir cost error (${res.status})`);
  }

  const options: ShippingOption[] = (body.data ?? [])
    .filter((row) => typeof row.cost === 'number' && row.cost >= 0 && row.code && row.service)
    .map((row) => {
      const courierCode = String(row.code).toLowerCase();
      const service = String(row.service);
      return {
        courierCode,
        courierName: row.name || courierCode.toUpperCase(),
        service,
        description: row.description || service,
        cost: Math.round(row.cost!),
        etd: row.etd ? (row.etd.toLowerCase().includes('hari') ? row.etd : `${row.etd} hari`) : '-',
        optionKey: `${courierCode}:${service}`,
      };
    });

  return { mode, originLabel, weightGrams: safeWeight, options };
}

/**
 * Authoritative server-side verification of a buyer's selected shipping option.
 * Returns the verified fee and formatted courier label, never trusting browser prices.
 */
export async function verifyShippingSelection(params: {
  destinationId: string | null;
  courierOption: string | null;
  weightGrams: number;
  fallbackFee: number;
}): Promise<{ fee: number; courierLabel: string | null }> {
  const mode = shippingMode();
  if (mode === 'flat') {
    return { fee: params.fallbackFee, courierLabel: 'Kurir Koperasi' };
  }
  if (!params.destinationId || !params.courierOption) {
    throw new Error('Pilih kota tujuan dan layanan pengiriman RajaOngkir.');
  }

  const { options } = await calculateDomesticShipping(params.destinationId, params.weightGrams);
  const match = options.find((opt) => opt.optionKey === params.courierOption);
  if (!match) {
    throw new Error('Layanan kurir yang dipilih tidak tersedia untuk tujuan ini. Hitung ulang ongkir.');
  }

  const label = `${match.courierName} · ${match.service}${match.etd && match.etd !== '-' ? ` (${match.etd})` : ''}`;
  return { fee: match.cost, courierLabel: label };
}

