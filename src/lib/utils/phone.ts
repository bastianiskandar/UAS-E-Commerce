/** Indonesian mobile numbers. Stored as E.164 (+628…); shown as 0812-3456-7890. */

/** "0812 3456 7890", "+62 812-3456-7890", "6281234567890" → "+6281234567890"; null when not a valid mobile number. */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, '');
  if (digits.startsWith('62')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = digits.slice(1);
  // Indonesian mobile numbers start with 8 and have 9 to 12 digits after the country code.
  if (!/^8\d{8,11}$/.test(digits)) return null;
  return `+62${digits}`;
}

/** "+6281234567890" → "0812-3456-7890" */
export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return '-';
  const local = e164.startsWith('+62') ? `0${e164.slice(3)}` : e164;
  return local.replace(/^(\d{4})(\d{4})(\d+)$/, '$1-$2-$3');
}

/** Formats while typing: "081234567890" → "0812-3456-7890". */
export function formatPhoneInput(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 13);
  if (d.length <= 4) return d;
  if (d.length <= 8) return `${d.slice(0, 4)}-${d.slice(4)}`;
  return `${d.slice(0, 4)}-${d.slice(4, 8)}-${d.slice(8)}`;
}
