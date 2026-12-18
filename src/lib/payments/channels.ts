export const PAYMENT_CHANNELS = ['qris', 'bank', 'ewallet', 'all'] as const;
export type PaymentChannel = (typeof PAYMENT_CHANNELS)[number];

export function isPaymentChannel(value: unknown): value is PaymentChannel {
  return typeof value === 'string' && (PAYMENT_CHANNELS as readonly string[]).includes(value);
}

export function enabledPaymentsFor(channel: PaymentChannel): string[] | undefined {
  switch (channel) {
    case 'qris': return ['other_qris'];
    case 'bank': return ['bank_transfer', 'bca_va', 'bni_va', 'bri_va', 'permata_va', 'echannel', 'cimb_va', 'danamon_va', 'bsi_va'];
    case 'ewallet': return ['gopay', 'shopeepay', 'ovo', 'dana'];
    case 'all': return undefined;
  }
}

/** Older pending transactions use the merchant's default methods. */
export function channelFromRaw(raw: unknown): PaymentChannel {
  if (raw && typeof raw === 'object' && 'requestedChannel' in raw && isPaymentChannel(raw.requestedChannel)) {
    return raw.requestedChannel;
  }
  return 'all';
}
