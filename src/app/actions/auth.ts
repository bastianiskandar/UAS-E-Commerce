'use server';

import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';

import { safeNext } from '@/lib/actions';
import { logAudit } from '@/lib/audit';
import { burnPasswordCheck, hashPassword, verifyPassword } from '@/lib/auth/password';
import { hit, reset } from '@/lib/auth/rate-limit';
import { isStaff } from '@/lib/auth/roles';
import { createSession, destroySession, getCurrentUser } from '@/lib/auth/session';
import { db, schema } from '@/lib/db';
import { clientInfo } from '@/lib/request';
import { normalizePhone } from '@/lib/utils/phone';
import { loginSchema, parseForm, registerSchema, type ActionResult } from '@/lib/validation';

const WRONG = 'Nomor HP atau password salah.';

export async function loginAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(loginSchema, formData);
  if (!parsed.ok) return parsed;

  const phone = normalizePhone(parsed.data.phone);
  const { ip } = await clientInfo();
  const byIp = hit(`login:ip:${ip}`, 30, 15 * 60_000);
  const byPhone = hit(`login:phone:${phone ?? parsed.data.phone}`, 5, 15 * 60_000);
  if (!byIp.ok || !byPhone.ok) {
    const minutes = Math.ceil(Math.max(byIp.retryAfterSec, byPhone.retryAfterSec) / 60);
    return { ok: false, error: `Terlalu banyak percobaan masuk. Coba lagi dalam ${minutes} menit.` };
  }

  const [user] = phone ? await db.select().from(schema.users).where(eq(schema.users.phone, phone)).limit(1) : [];
  if (!user) {
    await burnPasswordCheck(parsed.data.password);
    return { ok: false, error: WRONG };
  }
  if (!(await verifyPassword(user.passwordHash, parsed.data.password))) {
    await logAudit({ actorId: user.id, action: 'auth.login_failed' });
    return { ok: false, error: WRONG };
  }
  if (user.status !== 'active') return { ok: false, error: 'Akun ini dinonaktifkan. Hubungi pengurus koperasi.' };

  reset(`login:phone:${phone}`);
  await db.update(schema.users).set({ lastLoginAt: new Date() }).where(eq(schema.users.id, user.id));
  await createSession(user.id);
  await logAudit({ actorId: user.id, action: 'auth.login' });
  redirect(safeNext(formData.get('next'), isStaff(user.role) ? '/admin' : '/produk'));
}

export async function registerAction(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(registerSchema, formData);
  if (!parsed.ok) return parsed;

  const { ip } = await clientInfo();
  if (!hit(`register:ip:${ip}`, 10, 60 * 60_000).ok) {
    return { ok: false, error: 'Terlalu banyak pendaftaran dari perangkat ini. Coba lagi nanti.' };
  }

  const { name, phone, password } = parsed.data;
  const [taken] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.phone, phone)).limit(1);
  if (taken) return { ok: false, error: 'Nomor HP ini sudah terdaftar.', fieldErrors: { phone: 'Sudah terdaftar. Silakan masuk.' } };

  const [user] = await db
    .insert(schema.users)
    .values({ name, phone, passwordHash: await hashPassword(password), role: 'customer' })
    .returning({ id: schema.users.id });
  await createSession(user!.id);
  await logAudit({ actorId: user!.id, action: 'auth.registered' });
  redirect(safeNext(formData.get('next'), '/produk'));
}

export async function logoutAction(): Promise<void> {
  const user = await getCurrentUser();
  await destroySession();
  if (user) await logAudit({ actorId: user.id, action: 'auth.logout' });
  redirect('/');
}
