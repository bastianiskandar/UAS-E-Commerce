import { z } from 'zod';

import { PASSWORD_MIN_LENGTH } from '@/lib/constants';
import { normalizePhone } from '@/lib/utils/phone';

/** Result shape every server action returns to its form. */
export type ActionResult<T = undefined> =
  | ({ ok: true } & ([T] extends [undefined] ? { data?: undefined } : { data: T }))
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export const phoneField = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const normalized = normalizePhone(v);
    if (!normalized) {
      ctx.addIssue({ code: 'custom', message: 'Nomor HP tidak valid. Contoh: 0812-3456-7890' });
      return z.NEVER;
    }
    return normalized;
  });

// Fields hidden by the form (e.g. the address for pickup orders) are not submitted at all.
// eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- zod schema type is inferred
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter`)
    .optional()
    .transform((v) => (v ? v : null));

const name = z.string().trim().min(2, 'Nama minimal 2 huruf').max(80, 'Nama maksimal 80 huruf');
const password = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password minimal ${PASSWORD_MIN_LENGTH} karakter`)
  .max(128, 'Password maksimal 128 karakter');
const rupiah = z.coerce.number({ message: 'Isi dengan angka' }).int('Isi dengan angka bulat').min(0, 'Tidak boleh negatif').max(1_000_000_000);
const qty = z.coerce.number({ message: 'Isi dengan angka' }).int('Isi dengan angka bulat');

export const loginSchema = z.object({
  phone: z.string().trim().min(1, 'Isi nomor HP'),
  password: z.string().min(1, 'Isi password').max(128),
});

export const registerSchema = z
  .object({ name, phone: phoneField, password, confirm: z.string() })
  .refine((d) => d.password === d.confirm, { message: 'Konfirmasi password tidak sama', path: ['confirm'] });

export const profileSchema = z.object({
  name,
  email: z
    .string()
    .trim()
    .max(120)
    .transform((v) => (v === '' ? null : v.toLowerCase()))
    .refine((v) => v === null || z.email().safeParse(v).success, 'Format email tidak valid'),
  address: optionalText(300),
  city: optionalText(80),
  postalCode: optionalText(10),
});

export const passwordChangeSchema = z
  .object({ current: z.string().min(1, 'Isi password lama'), password, confirm: z.string() })
  .refine((d) => d.password === d.confirm, { message: 'Konfirmasi password tidak sama', path: ['confirm'] });

export const checkoutSchema = z
  .object({
    fulfillment: z.enum(['pickup', 'delivery'], { message: 'Pilih cara pengambilan' }),
    recipientName: name,
    recipientPhone: phoneField,
    address: optionalText(300),
    destinationId: optionalText(40),
    destinationLabel: optionalText(160),
    courierOption: optionalText(80),
    notes: optionalText(300),
  })
  .refine((d) => d.fulfillment === 'pickup' || (d.address && d.address.length >= 10), {
    message: 'Tulis alamat lengkap (jalan, nomor, kelurahan, kota)',
    path: ['address'],
  });

export const productSchema = z.object({
  name: z.string().trim().min(2, 'Nama produk minimal 2 huruf').max(100),
  categoryId: z
    .string()
    .trim()
    .transform((v) => (v === '' ? null : v))
    .refine((v) => v === null || z.uuid().safeParse(v).success, 'Kategori tidak valid'),
  unit: z.string().trim().min(1, 'Isi satuan, misalnya kg').max(30),
  price: rupiah.refine((v) => v > 0, 'Harga harus lebih dari 0'),
  minOrder: qty.min(1, 'Minimal 1').max(100_000),
  description: z.string().trim().max(2000, 'Maksimal 2000 karakter'),
  isActive: z
    .string()
    .optional()
    .transform((v) => v === 'on' || v === 'true'),
});

export const stockAdjustSchema = z.object({
  delta: qty.refine((v) => v !== 0, 'Isi jumlah selain 0').refine((v) => Math.abs(v) <= 1_000_000, 'Jumlah terlalu besar'),
  reason: z.string().trim().min(3, 'Tulis alasan penyesuaian').max(200),
});

export const depositSchema = z.object({
  farmerId: z.uuid('Pilih petani'),
  productId: z.uuid('Pilih produk'),
  quantity: qty.min(1, 'Minimal 1').max(1_000_000),
  unitPrice: rupiah,
  notes: optionalText(300),
});

export const farmerSchema = z.object({
  name,
  phone: z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (v === '') return null;
      const normalized = normalizePhone(v);
      if (!normalized) {
        ctx.addIssue({ code: 'custom', message: 'Nomor HP tidak valid' });
        return z.NEVER;
      }
      return normalized;
    }),
  village: optionalText(120),
  notes: optionalText(300),
});

export const settingsSchema = z.object({
  storeName: z.string().trim().min(3, 'Nama koperasi minimal 3 huruf').max(100),
  storeTagline: z.string().trim().max(160),
  storeAddress: z.string().trim().max(300),
  storePhone: z.string().trim().max(40),
  deliveryFee: rupiah,
  pickupNote: z.string().trim().max(300),
  orderPrefix: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2,5}$/, 'Gunakan 2 sampai 5 huruf, misalnya KTM'),
});

/** Validates FormData against a schema and flattens errors for the form. */
export function parseForm<S extends z.ZodType>(
  schema: S,
  formData: FormData,
): { ok: true; data: z.output<S> } | { ok: false; error: string; fieldErrors: Record<string, string> } {
  const raw: Record<string, FormDataEntryValue> = {};
  for (const [key, value] of formData.entries()) if (!(value instanceof File)) raw[key] = value;
  const result = schema.safeParse(raw);
  if (result.success) return { ok: true, data: result.data };
  const fieldErrors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = String(issue.path[0] ?? 'form');
    fieldErrors[key] ??= issue.message;
  }
  return { ok: false, error: 'Periksa kembali isian yang ditandai.', fieldErrors };
}
