/** Display formatting for Indonesia: Rupiah, id-ID numbers and WIB (Asia/Jakarta) time. */

export const LOCALE = 'id-ID';
export const TIME_ZONE = 'Asia/Jakarta';

const rupiah = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const number = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });

/** 125000 → "Rp125.000" */
export function formatRupiah(value: number): string {
  return rupiah.format(Math.round(value)).replace(/\s/g, '');
}

/** Short form for dashboard cards: 1250000 → "Rp1,25 jt" */
export function formatRupiahShort(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `Rp${(value / 1_000_000_000).toLocaleString(LOCALE, { maximumFractionDigits: 2 })} M`;
  if (abs >= 1_000_000) return `Rp${(value / 1_000_000).toLocaleString(LOCALE, { maximumFractionDigits: 2 })} jt`;
  if (abs >= 1_000) return `Rp${(value / 1_000).toLocaleString(LOCALE, { maximumFractionDigits: 1 })} rb`;
  return formatRupiah(value);
}

export function formatNumber(value: number): string {
  return number.format(value);
}

function toDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isFinite(d.getTime()) ? d : null;
}

/** "20 Nov 2026" */
export function formatDate(value: Date | string | null | undefined): string {
  const d = toDate(value);
  if (!d) return '-';
  return d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', timeZone: TIME_ZONE });
}

/** "20 Nov 2026, 14.32 WIB" */
export function formatDateTime(value: Date | string | null | undefined): string {
  const d = toDate(value);
  if (!d) return '-';
  const date = d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', timeZone: TIME_ZONE });
  const time = d.toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit', timeZone: TIME_ZONE });
  return `${date}, ${time} WIB`;
}

/** "5 menit lalu", "kemarin", "3 hari lalu"; older dates fall back to formatDate. */
export function formatRelative(value: Date | string | null | undefined, now: number = Date.now()): string {
  const d = toDate(value);
  if (!d) return '-';
  const diff = Math.round((now - d.getTime()) / 1000);
  if (diff < 0) return formatDateTime(d);
  if (diff < 60) return 'baru saja';
  if (diff < 3600) return `${Math.floor(diff / 60)} menit lalu`;
  if (diff < 86_400) return `${Math.floor(diff / 3600)} jam lalu`;
  const days = Math.floor(diff / 86_400);
  if (days === 1) return 'kemarin';
  if (days < 7) return `${days} hari lalu`;
  return formatDate(d);
}
