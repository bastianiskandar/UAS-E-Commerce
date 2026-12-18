import 'server-only';

import { cache } from 'react';

import { db, schema } from '@/lib/db';

export interface StoreSettings {
  storeName: string;
  storeTagline: string;
  storeAddress: string;
  storePhone: string;
  deliveryFee: number;
  pickupNote: string;
  orderPrefix: string;
}

const DEFAULTS: StoreSettings = {
  storeName: 'Koperasi Tani',
  storeTagline: 'Hasil panen petani anggota, langsung dari gudang koperasi.',
  storeAddress: '',
  storePhone: '',
  deliveryFee: 15000,
  pickupNote: 'Ambil di gudang koperasi pada jam kerja.',
  orderPrefix: 'KOP',
};

export const SETTING_KEYS = {
  storeName: 'store_name',
  storeTagline: 'store_tagline',
  storeAddress: 'store_address',
  storePhone: 'store_phone',
  deliveryFee: 'delivery_fee',
  pickupNote: 'pickup_note',
  orderPrefix: 'order_prefix',
} as const satisfies Record<keyof StoreSettings, string>;

export const getSettings = cache(async (): Promise<StoreSettings> => {
  const rows = await db.select().from(schema.settings);
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const read = (key: keyof StoreSettings): string | undefined => map.get(SETTING_KEYS[key]);
  const fee = Number(read('deliveryFee'));
  return {
    storeName: read('storeName') || DEFAULTS.storeName,
    storeTagline: read('storeTagline') || DEFAULTS.storeTagline,
    storeAddress: read('storeAddress') ?? DEFAULTS.storeAddress,
    storePhone: read('storePhone') ?? DEFAULTS.storePhone,
    deliveryFee: Number.isInteger(fee) && fee >= 0 ? fee : DEFAULTS.deliveryFee,
    pickupNote: read('pickupNote') || DEFAULTS.pickupNote,
    orderPrefix: read('orderPrefix') || DEFAULTS.orderPrefix,
  };
});
