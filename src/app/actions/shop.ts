'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { assertOrderCode, assertUuid, errorMessage, requestOrigin } from '@/lib/actions';
import { logAudit } from '@/lib/audit';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { can } from '@/lib/auth/roles';
import { destroyAllSessions, getCurrentUser, createSession } from '@/lib/auth/session';
import { addToCart, removeFromCart, setCartQuantity } from '@/lib/cart';
import { db, schema } from '@/lib/db';
import { cancelOrder, completeOrder, createOrderFromCart, isUniqueViolation, OrderError } from '@/lib/orders/service';
import { simulatePayment, startPayment, syncOrderPayments, type StartPaymentResult } from '@/lib/payments/service';
import { isPaymentChannel } from '@/lib/payments/channels';
import { checkoutSchema, parseForm, passwordChangeSchema, profileSchema, type ActionResult } from '@/lib/validation';

async function signedIn(): Promise<NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>> {
  const user = await getCurrentUser();
  if (!user) throw new OrderError('Silakan masuk terlebih dahulu.');
  return user;
}

function toQty(value: unknown): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 100_000) throw new OrderError('Jumlah tidak valid.');
  return n;
}

/* ── Cart ───────────────────────────────────────────────────────── */

export async function addToCartAction(productId: string, quantity: number): Promise<ActionResult> {
  try {
    const user = await signedIn();
    await addToCart(user.id, assertUuid(productId, 'Produk'), Math.max(1, toQty(quantity)));
    revalidatePath('/', 'layout');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, 'cart.add') };
  }
}

export async function setCartQuantityAction(productId: string, quantity: number): Promise<ActionResult> {
  try {
    const user = await signedIn();
    await setCartQuantity(user.id, assertUuid(productId, 'Produk'), toQty(quantity));
    revalidatePath('/keranjang');
    revalidatePath('/', 'layout');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, 'cart.set') };
  }
}

export async function removeFromCartAction(productId: string): Promise<ActionResult> {
  try {
    const user = await signedIn();
    await removeFromCart(user.id, assertUuid(productId, 'Produk'));
    revalidatePath('/keranjang');
    revalidatePath('/', 'layout');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, 'cart.remove') };
  }
}

/* ── Orders ─────────────────────────────────────────────────────── */

export async function checkoutAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(checkoutSchema, formData);
  if (!parsed.ok) return parsed;
  let code: string;
  try {
    const user = await signedIn();
    code = await createOrderFromCart(user, parsed.data);
    await logAudit({ actorId: user.id, action: 'order.created', entity: 'order', entityId: code });
  } catch (err) {
    return { ok: false, error: errorMessage(err, 'checkout') };
  }
  revalidatePath('/', 'layout');
  redirect(`/pesanan/${code}?baru=1`);
}

export async function startPaymentAction(code: string, channel: unknown): Promise<ActionResult<StartPaymentResult>> {
  try {
    const user = await signedIn();
    if (!isPaymentChannel(channel)) throw new OrderError('Metode pembayaran tidak valid.');
    const data = await startPayment(user, assertOrderCode(code), await requestOrigin(), channel);
    return { ok: true, data };
  } catch (err) {
    return { ok: false, error: errorMessage(err, 'payment.start') };
  }
}

/** Re-checks the payment with Midtrans (buyer returning from payment, or staff). */
export async function syncPaymentAction(code: string): Promise<ActionResult> {
  try {
    const user = await signedIn();
    const valid = assertOrderCode(code);
    const [order] = await db.select({ userId: schema.orders.userId }).from(schema.orders).where(eq(schema.orders.code, valid)).limit(1);
    if (!order || (order.userId !== user.id && !can(user.role, 'orders:view_all'))) throw new OrderError('Pesanan tidak ditemukan.');
    await syncOrderPayments(valid);
    revalidatePath(`/pesanan/${valid}`);
    revalidatePath(`/admin/pesanan/${valid}`);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, 'payment.sync') };
  }
}

export async function simulatePaymentAction(code: string): Promise<ActionResult> {
  try {
    const user = await signedIn();
    const valid = assertOrderCode(code);
    await simulatePayment(user, valid);
    revalidatePath(`/pesanan/${valid}`);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, 'payment.simulate') };
  }
}

export async function cancelOrderAction(code: string): Promise<ActionResult> {
  try {
    const user = await signedIn();
    const valid = assertOrderCode(code);
    await cancelOrder(user, valid);
    await logAudit({ actorId: user.id, action: 'order.cancelled', entity: 'order', entityId: valid });
    revalidatePath(`/pesanan/${valid}`);
    revalidatePath('/pesanan');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, 'order.cancel') };
  }
}

export async function confirmReceivedAction(code: string): Promise<ActionResult> {
  try {
    const user = await signedIn();
    const valid = assertOrderCode(code);
    await completeOrder(user, valid);
    revalidatePath(`/pesanan/${valid}`);
    revalidatePath('/pesanan');
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, 'order.receive') };
  }
}

/* ── Account ────────────────────────────────────────────────────── */

export async function updateProfileAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(profileSchema, formData);
  if (!parsed.ok) return parsed;
  try {
    const user = await signedIn();
    await db
      .update(schema.users)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(schema.users.id, user.id));
    revalidatePath('/akun');
    return { ok: true };
  } catch (err) {
    if (isUniqueViolation(err, 'users_email_key')) {
      return { ok: false, error: 'Email ini sudah dipakai akun lain.', fieldErrors: { email: 'Sudah dipakai akun lain' } };
    }
    return { ok: false, error: errorMessage(err, 'account.profile') };
  }
}

export async function changePasswordAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(passwordChangeSchema, formData);
  if (!parsed.ok) return parsed;
  try {
    const user = await signedIn();
    const [row] = await db.select({ hash: schema.users.passwordHash }).from(schema.users).where(eq(schema.users.id, user.id)).limit(1);
    if (!row || !(await verifyPassword(row.hash, parsed.data.current))) {
      return { ok: false, error: 'Password lama salah.', fieldErrors: { current: 'Password lama salah' } };
    }
    await db
      .update(schema.users)
      .set({ passwordHash: await hashPassword(parsed.data.password), updatedAt: new Date() })
      .where(eq(schema.users.id, user.id));
    // Sign out every other device, then keep this one signed in.
    await destroyAllSessions(user.id);
    await createSession(user.id);
    await logAudit({ actorId: user.id, action: 'auth.password_changed' });
    return { ok: true };
  } catch (err) {
    return { ok: false, error: errorMessage(err, 'account.password') };
  }
}
