'use server';

import { randomBytes } from 'node:crypto';

import { and, eq, gte, inArray, ne, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { assertOrderCode, assertUuid, errorMessage } from '@/lib/actions';
import { logAudit } from '@/lib/audit';
import { hashPassword } from '@/lib/auth/password';
import { can, type Permission, type Role } from '@/lib/auth/roles';
import { destroyAllSessions, getCurrentUser, type CurrentUser } from '@/lib/auth/session';
import { slugify } from '@/lib/catalog';
import { db, schema } from '@/lib/db';
import { completeOrder, isUniqueViolation, markRefunded, OrderError, rejectOrder, shipOrder, validateOrder } from '@/lib/orders/service';
import { SETTING_KEYS } from '@/lib/settings';
import { deleteImage, saveImage } from '@/lib/uploads';
import {
  depositSchema,
  farmerSchema,
  parseForm,
  productSchema,
  settingsSchema,
  stockAdjustSchema,
  type ActionResult,
} from '@/lib/validation';

async function staff(permission: Permission): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || !can(user.role, permission)) throw new OrderError('Anda tidak memiliki izin untuk tindakan ini.');
  return user;
}

const fail = (err: unknown, ctx: string): ActionResult => ({ ok: false, error: errorMessage(err, ctx) });

function refreshOrder(code: string): void {
  revalidatePath(`/admin/pesanan/${code}`);
  revalidatePath('/admin/pesanan');
  revalidatePath('/admin');
  revalidatePath(`/pesanan/${code}`);
}

/* ── Orders ─────────────────────────────────────────────────────── */

export async function validateOrderAction(code: string): Promise<ActionResult> {
  try {
    const user = await staff('orders:validate');
    const valid = assertOrderCode(code);
    await validateOrder(user, valid);
    refreshOrder(valid);
    return { ok: true };
  } catch (err) {
    return fail(err, 'admin.order.validate');
  }
}

const reasonSchema = z.object({
  code: z.string(),
  reason: z.string().trim().min(5, 'Tulis alasan minimal 5 huruf').max(300),
});

export async function rejectOrderAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(reasonSchema, formData);
  if (!parsed.ok) return parsed;
  try {
    const user = await staff('orders:validate');
    const valid = assertOrderCode(parsed.data.code);
    await rejectOrder(user, valid, parsed.data.reason);
    refreshOrder(valid);
    return { ok: true };
  } catch (err) {
    return fail(err, 'admin.order.reject');
  }
}

const shipSchema = z.object({
  code: z.string(),
  courier: z.string().trim().max(60).transform((v) => (v === '' ? null : v)),
  trackingNumber: z.string().trim().max(60).transform((v) => (v === '' ? null : v)),
});

export async function shipOrderAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(shipSchema, formData);
  if (!parsed.ok) return parsed;
  try {
    const user = await staff('orders:ship');
    const valid = assertOrderCode(parsed.data.code);
    await shipOrder(user, valid, parsed.data.courier, parsed.data.trackingNumber);
    refreshOrder(valid);
    return { ok: true };
  } catch (err) {
    return fail(err, 'admin.order.ship');
  }
}

/** Delivery validation by a validator (when the buyer has not confirmed it themselves). */
export async function completeOrderAction(code: string, note: string): Promise<ActionResult> {
  try {
    const user = await staff('orders:complete');
    const valid = assertOrderCode(code);
    await completeOrder(user, valid, note.trim().slice(0, 300) || undefined);
    await logAudit({ actorId: user.id, action: 'order.delivery_validated', entity: 'order', entityId: valid });
    refreshOrder(valid);
    return { ok: true };
  } catch (err) {
    return fail(err, 'admin.order.complete');
  }
}

const refundSchema = z.object({ code: z.string(), note: z.string().trim().min(5, 'Tulis keterangan pengembalian dana').max(300) });

export async function markRefundedAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(refundSchema, formData);
  if (!parsed.ok) return parsed;
  try {
    const user = await staff('orders:validate');
    const valid = assertOrderCode(parsed.data.code);
    await markRefunded(user, valid, parsed.data.note);
    refreshOrder(valid);
    return { ok: true };
  } catch (err) {
    return fail(err, 'admin.order.refund');
  }
}

/* ── Products ───────────────────────────────────────────────────── */

async function uniqueSlug(name: string, exceptId?: string): Promise<string> {
  const base = slugify(name) || 'produk';
  for (let i = 0; i < 50; i++) {
    const slug = i === 0 ? base : `${base}-${i + 1}`;
    const [hit] = await db
      .select({ id: schema.products.id })
      .from(schema.products)
      .where(exceptId ? and(eq(schema.products.slug, slug), ne(schema.products.id, exceptId)) : eq(schema.products.slug, slug))
      .limit(1);
    if (!hit) return slug;
  }
  return `${base}-${randomBytes(3).toString('hex')}`;
}

export async function saveProductAction(_prev: ActionResult<{ id: string }> | null, formData: FormData): Promise<ActionResult<{ id: string }>> {
  const parsed = parseForm(productSchema, formData);
  if (!parsed.ok) return parsed;
  const image = formData.get('image');
  let savedImage: string | null = null;
  try {
    const user = await staff('products:manage');
    const id = formData.get('id') ? assertUuid(formData.get('id'), 'Produk') : null;
    if (image instanceof File && image.size > 0) savedImage = await saveImage(image);

    const values = { ...parsed.data, ...(savedImage && { imagePath: savedImage }), updatedAt: new Date() };
    let productId: string;
    if (id) {
      const [before] = await db.select().from(schema.products).where(eq(schema.products.id, id)).limit(1);
      if (!before) throw new OrderError('Produk tidak ditemukan.');
      const slug = before.name === parsed.data.name ? before.slug : await uniqueSlug(parsed.data.name, id);
      await db.update(schema.products).set({ ...values, slug }).where(eq(schema.products.id, id));
      if (savedImage) await deleteImage(before.imagePath);
      productId = id;
      await logAudit({
        actorId: user.id,
        action: 'product.updated',
        entity: 'product',
        entityId: id,
        details: { price: { from: before.price, to: parsed.data.price }, isActive: parsed.data.isActive },
      });
    } else {
      const [created] = await db
        .insert(schema.products)
        .values({ ...values, slug: await uniqueSlug(parsed.data.name), stock: 0 })
        .returning({ id: schema.products.id });
      productId = created!.id;
      await logAudit({ actorId: user.id, action: 'product.created', entity: 'product', entityId: productId });
    }
    revalidatePath('/admin/produk');
    revalidatePath('/produk');
    return { ok: true, data: { id: productId } };
  } catch (err) {
    if (savedImage) await deleteImage(savedImage);
    return fail(err, 'admin.product.save') as ActionResult<{ id: string }>;
  }
}

export async function adjustStockAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(stockAdjustSchema, formData);
  if (!parsed.ok) return parsed;
  try {
    const user = await staff('products:manage');
    const productId = assertUuid(formData.get('productId'), 'Produk');
    const { delta, reason } = parsed.data;
    const done = await db
      .update(schema.products)
      .set({ stock: sql`${schema.products.stock} + ${delta}`, updatedAt: new Date() })
      .where(and(eq(schema.products.id, productId), gte(schema.products.stock, Math.max(0, -delta))))
      .returning({ stock: schema.products.stock });
    if (!done.length) throw new OrderError('Stok tidak cukup untuk dikurangi sebanyak itu.');
    await logAudit({ actorId: user.id, action: 'product.stock_adjusted', entity: 'product', entityId: productId, details: { delta, reason } });
    revalidatePath('/admin/produk');
    revalidatePath('/produk');
    return { ok: true };
  } catch (err) {
    return fail(err, 'admin.product.stock');
  }
}

/* ── Farmer deposits and payouts ────────────────────────────────── */

export async function createDepositAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(depositSchema, formData);
  if (!parsed.ok) return parsed;
  try {
    const user = await staff('deposits:manage');
    const { farmerId, productId, quantity, unitPrice, notes } = parsed.data;
    await db.transaction(async (tx) => {
      const [farmer] = await tx.select({ isActive: schema.farmers.isActive }).from(schema.farmers).where(eq(schema.farmers.id, farmerId));
      if (!farmer?.isActive) throw new OrderError('Petani tidak ditemukan atau tidak aktif.');
      const updated = await tx
        .update(schema.products)
        .set({ stock: sql`${schema.products.stock} + ${quantity}`, updatedAt: new Date() })
        .where(eq(schema.products.id, productId))
        .returning({ id: schema.products.id });
      if (!updated.length) throw new OrderError('Produk tidak ditemukan.');
      await tx.insert(schema.deposits).values({
        farmerId,
        productId,
        quantity,
        unitPrice,
        total: quantity * unitPrice,
        notes,
        receivedBy: user.id,
      });
    });
    await logAudit({ actorId: user.id, action: 'deposit.created', entity: 'product', entityId: productId, details: { farmerId, quantity, unitPrice } });
    revalidatePath('/admin/setoran');
    revalidatePath('/admin/produk');
    revalidatePath('/produk');
    return { ok: true };
  } catch (err) {
    return fail(err, 'admin.deposit.create');
  }
}

/** Marks a farmer's unpaid deposits (all, or a chosen set) as paid out. */
export async function payFarmerAction(farmerId: string, depositIds?: string[]): Promise<ActionResult<{ count: number; total: number }>> {
  try {
    const user = await staff('deposits:payout');
    const fid = assertUuid(farmerId, 'Petani');
    const ids = depositIds?.map((d) => assertUuid(d, 'Setoran'));
    const paid = await db
      .update(schema.deposits)
      .set({ payoutStatus: 'paid', paidAt: new Date(), paidBy: user.id })
      .where(
        and(
          eq(schema.deposits.farmerId, fid),
          eq(schema.deposits.payoutStatus, 'unpaid'),
          ...(ids?.length ? [inArray(schema.deposits.id, ids)] : []),
        ),
      )
      .returning({ total: schema.deposits.total });
    const total = paid.reduce((s, r) => s + r.total, 0);
    await logAudit({ actorId: user.id, action: 'deposit.paid_out', entity: 'farmer', entityId: fid, details: { count: paid.length, total } });
    revalidatePath('/admin/setoran');
    revalidatePath('/admin/petani');
    return { ok: true, data: { count: paid.length, total } };
  } catch (err) {
    return fail(err, 'admin.deposit.pay') as ActionResult<{ count: number; total: number }>;
  }
}

/* ── Farmers ────────────────────────────────────────────────────── */

export async function saveFarmerAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(farmerSchema, formData);
  if (!parsed.ok) return parsed;
  try {
    const user = await staff('farmers:manage');
    const id = formData.get('id') ? assertUuid(formData.get('id'), 'Petani') : null;
    if (id) {
      await db.update(schema.farmers).set(parsed.data).where(eq(schema.farmers.id, id));
    } else {
      await db.insert(schema.farmers).values(parsed.data);
    }
    await logAudit({ actorId: user.id, action: id ? 'farmer.updated' : 'farmer.created', entity: 'farmer', entityId: id ?? undefined });
    revalidatePath('/admin/petani');
    revalidatePath('/admin/setoran');
    return { ok: true };
  } catch (err) {
    return fail(err, 'admin.farmer.save');
  }
}

export async function setFarmerActiveAction(farmerId: string, active: boolean): Promise<ActionResult> {
  try {
    const user = await staff('farmers:manage');
    const id = assertUuid(farmerId, 'Petani');
    await db.update(schema.farmers).set({ isActive: active }).where(eq(schema.farmers.id, id));
    await logAudit({ actorId: user.id, action: active ? 'farmer.activated' : 'farmer.deactivated', entity: 'farmer', entityId: id });
    revalidatePath('/admin/petani');
    return { ok: true };
  } catch (err) {
    return fail(err, 'admin.farmer.active');
  }
}

/* ── Users ──────────────────────────────────────────────────────── */

const ROLES: Role[] = ['admin', 'validator', 'operator', 'farmer', 'customer'];

export async function updateUserAction(userId: string, change: { role?: Role; status?: 'active' | 'suspended' }): Promise<ActionResult> {
  try {
    const admin = await staff('users:manage');
    const id = assertUuid(userId, 'Pengguna');
    if (id === admin.id) throw new OrderError('Peran dan status akun sendiri tidak bisa diubah dari sini.');
    if (change.role && !ROLES.includes(change.role)) throw new OrderError('Peran tidak valid.');
    if (change.status && !['active', 'suspended'].includes(change.status)) throw new OrderError('Status tidak valid.');

    const [target] = await db.select().from(schema.users).where(eq(schema.users.id, id)).limit(1);
    if (!target) throw new OrderError('Pengguna tidak ditemukan.');
    await db
      .update(schema.users)
      .set({ ...(change.role && { role: change.role }), ...(change.status && { status: change.status }), updatedAt: new Date() })
      .where(eq(schema.users.id, id));

    // A farmer account follows the farmer record with the same phone number.
    if (change.role === 'farmer') {
      await db
        .update(schema.farmers)
        .set({ userId: id })
        .where(and(eq(schema.farmers.phone, target.phone), sql`${schema.farmers.userId} IS NULL`));
    }
    // Role changes and suspensions take effect immediately on every device.
    if (change.status === 'suspended' || change.role) await destroyAllSessions(id);

    await logAudit({ actorId: admin.id, action: 'user.updated', entity: 'user', entityId: id, details: { ...change, from: { role: target.role, status: target.status } } });
    revalidatePath('/admin/pengguna');
    return { ok: true };
  } catch (err) {
    return fail(err, 'admin.user.update');
  }
}

/** Sets a one-time temporary password that the admin hands to the user. */
export async function resetPasswordAction(userId: string): Promise<ActionResult<{ password: string }>> {
  try {
    const admin = await staff('users:manage');
    const id = assertUuid(userId, 'Pengguna');
    if (id === admin.id) throw new OrderError('Ganti password sendiri lewat halaman Akun.');
    const temporary = `Kop-${randomBytes(4).toString('hex')}`;
    const updated = await db
      .update(schema.users)
      .set({ passwordHash: await hashPassword(temporary), updatedAt: new Date() })
      .where(eq(schema.users.id, id))
      .returning({ id: schema.users.id });
    if (!updated.length) throw new OrderError('Pengguna tidak ditemukan.');
    await destroyAllSessions(id);
    await logAudit({ actorId: admin.id, action: 'user.password_reset', entity: 'user', entityId: id });
    return { ok: true, data: { password: temporary } };
  } catch (err) {
    return fail(err, 'admin.user.reset') as ActionResult<{ password: string }>;
  }
}

/* ── Settings and categories ────────────────────────────────────── */

export async function saveSettingsAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(settingsSchema, formData);
  if (!parsed.ok) return parsed;
  try {
    const user = await staff('settings:manage');
    await db.transaction(async (tx) => {
      for (const [field, key] of Object.entries(SETTING_KEYS)) {
        const value = String(parsed.data[field as keyof typeof parsed.data]);
        await tx.insert(schema.settings).values({ key, value }).onConflictDoUpdate({ target: schema.settings.key, set: { value } });
      }
    });
    await logAudit({ actorId: user.id, action: 'settings.updated', details: parsed.data });
    revalidatePath('/', 'layout');
    return { ok: true };
  } catch (err) {
    return fail(err, 'admin.settings');
  }
}

export async function addCategoryAction(name: string): Promise<ActionResult> {
  try {
    const user = await staff('products:manage');
    const clean = name.trim().slice(0, 50);
    if (clean.length < 2) throw new OrderError('Nama kategori minimal 2 huruf.');
    await db.insert(schema.categories).values({ name: clean, slug: slugify(clean), sortOrder: 99 });
    await logAudit({ actorId: user.id, action: 'category.created', details: { name: clean } });
    revalidatePath('/admin/produk');
    revalidatePath('/produk');
    return { ok: true };
  } catch (err) {
    if (isUniqueViolation(err, 'categories_slug_key')) return { ok: false, error: 'Kategori dengan nama itu sudah ada.' };
    return fail(err, 'admin.category.add');
  }
}
