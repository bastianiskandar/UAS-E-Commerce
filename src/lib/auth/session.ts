import 'server-only';

import { createHash, randomBytes } from 'node:crypto';

import { and, eq, gt } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';

import { can, isStaff, type Permission, type Role } from '@/lib/auth/roles';
import { db, schema } from '@/lib/db';
import { clientInfo } from '@/lib/request';

export const SESSION_COOKIE = 'kop_session';
const SESSION_DAYS = 30;

export interface CurrentUser {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  role: Role;
  address: string | null;
  city: string | null;
  postalCode: string | null;
}

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  const { ip, userAgent } = await clientInfo();
  await db.insert(schema.sessions).values({ id: hashToken(token), userId, expiresAt, ip, userAgent });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    // Set COOKIE_SECURE=1 when the store is served over HTTPS.
    secure: process.env.COOKIE_SECURE === '1',
    path: '/',
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.id, hashToken(token)));
  jar.delete(SESSION_COOKIE);
}

/** Ends every session of a user, e.g. after a password change or suspension. */
export async function destroyAllSessions(userId: string): Promise<void> {
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, userId));
}

/** The signed-in user for this request, or null. Suspended accounts count as signed out. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const rows = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      phone: schema.users.phone,
      email: schema.users.email,
      role: schema.users.role,
      address: schema.users.address,
      city: schema.users.city,
      postalCode: schema.users.postalCode,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(
      and(eq(schema.sessions.id, hashToken(token)), gt(schema.sessions.expiresAt, new Date()), eq(schema.users.status, 'active')),
    )
    .limit(1);
  return rows[0] ?? null;
});

/** Pages: send signed-out visitors to the login page and come back afterwards. */
export async function requireUser(nextPath: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/masuk?next=${encodeURIComponent(nextPath)}`);
  return user;
}

/** Admin pages: staff only; anyone else gets a plain 404 so the area is not advertised. */
export async function requireStaff(nextPath: string, permission?: Permission): Promise<CurrentUser> {
  const user = await requireUser(nextPath);
  if (!isStaff(user.role) || (permission && !can(user.role, permission))) notFound();
  return user;
}
