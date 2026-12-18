/** Order status vocabulary for the UI (client-safe). */

export type OrderStatus =
  | 'pending_payment'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'completed'
  | 'cancelled'
  | 'rejected'
  | 'expired';

export type Fulfillment = 'pickup' | 'delivery';

export type Tone = 'amber' | 'blue' | 'brand' | 'green' | 'gray' | 'red';

export function statusLabel(status: OrderStatus, fulfillment: Fulfillment = 'delivery'): string {
  switch (status) {
    case 'pending_payment':
      return 'Menunggu pembayaran';
    case 'paid':
      return 'Menunggu validasi';
    case 'processing':
      return 'Diproses';
    case 'shipped':
      return fulfillment === 'pickup' ? 'Siap diambil' : 'Dikirim';
    case 'completed':
      return 'Selesai';
    case 'cancelled':
      return 'Dibatalkan';
    case 'rejected':
      return 'Ditolak';
    case 'expired':
      return 'Kedaluwarsa';
  }
}

export const STATUS_TONE: Record<OrderStatus, Tone> = {
  pending_payment: 'amber',
  paid: 'blue',
  processing: 'brand',
  shipped: 'brand',
  completed: 'green',
  cancelled: 'gray',
  rejected: 'red',
  expired: 'gray',
};

/** Steps shown in the buyer's progress tracker. */
export const PROGRESS: OrderStatus[] = ['pending_payment', 'paid', 'processing', 'shipped', 'completed'];

export const EVENT_LABELS: Record<string, string> = {
  created: 'Pesanan dibuat',
  payment_started: 'Pembayaran dimulai',
  paid: 'Pembayaran diterima',
  validated: 'Pesanan divalidasi',
  rejected: 'Pesanan ditolak',
  shipped: 'Pesanan dikirim',
  ready: 'Pesanan siap diambil',
  completed: 'Pesanan selesai',
  cancelled: 'Pesanan dibatalkan',
  expired: 'Pesanan kedaluwarsa',
  refunded: 'Dana dikembalikan',
  stock_unavailable: 'Stok tidak cukup setelah pembayaran',
};

export const FULFILLMENT_LABELS: Record<Fulfillment, string> = {
  pickup: 'Ambil di koperasi',
  delivery: 'Diantar',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  qris: 'QRIS',
  gopay: 'GoPay',
  shopeepay: 'ShopeePay',
  bank_transfer: 'Transfer bank (VA)',
  echannel: 'Mandiri Bill',
  credit_card: 'Kartu kredit/debit',
  cstore: 'Gerai retail',
  akulaku: 'Akulaku',
  simulation: 'Simulasi',
};
