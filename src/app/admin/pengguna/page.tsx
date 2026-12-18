import { asc, desc, ilike, or } from 'drizzle-orm';
import { Search } from 'lucide-react';
import type { Metadata } from 'next';
import type React from 'react';

import { UserRowActions } from '@/components/admin/people-forms';
import { Badge, Card, PageHeader } from '@/components/ui/display';
import { inputClass } from '@/components/ui/form';
import { ROLE_DESCRIPTIONS, ROLE_LABELS, type Role } from '@/lib/auth/roles';
import { requireStaff } from '@/lib/auth/session';
import { db, schema } from '@/lib/db';
import { formatRelative } from '@/lib/format';
import { cn } from '@/lib/utils';
import { formatPhone } from '@/lib/utils/phone';

export const metadata: Metadata = { title: 'Pengguna' };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }): Promise<React.JSX.Element> {
  const me = await requireStaff('/admin/pengguna', 'users:manage');
  const q = (await searchParams).q?.trim().slice(0, 60);
  const term = q ? `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%` : null;
  const rows = await db
    .select({
      id: schema.users.id,
      name: schema.users.name,
      phone: schema.users.phone,
      role: schema.users.role,
      status: schema.users.status,
      lastLoginAt: schema.users.lastLoginAt,
      createdAt: schema.users.createdAt,
    })
    .from(schema.users)
    .where(term ? or(ilike(schema.users.name, term), ilike(schema.users.phone, term)) : undefined)
    .orderBy(asc(schema.users.role), desc(schema.users.createdAt))
    .limit(300);

  return (
    <div>
      <PageHeader title="Pengguna" description="Atur peran petugas dan akun pembeli. Perubahan peran langsung berlaku dan membuat pengguna masuk ulang." />
      <details className="mb-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Penjelasan peran</summary>
        <ul className="mt-3 space-y-1.5">
          {(Object.keys(ROLE_LABELS) as Role[]).map((r) => (
            <li key={r}>
              <span className="font-semibold">{ROLE_LABELS[r]}:</span> <span className="text-[var(--color-text-secondary)]">{ROLE_DESCRIPTIONS[r]}</span>
            </li>
          ))}
        </ul>
      </details>
      <form action="/admin/pengguna" className="mb-4 max-w-md" role="search">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-text-muted)]" aria-hidden />
          <input type="search" name="q" defaultValue={q} placeholder="Cari nama atau nomor HP" aria-label="Cari pengguna" className={cn(inputClass, 'pl-10')} />
        </div>
      </form>
      <Card className="divide-y divide-[var(--color-border)]">
        {rows.map((u) => (
          <div key={u.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{u.name}</span>
                <Badge tone={u.role === 'customer' ? 'gray' : u.role === 'farmer' ? 'green' : 'brand'}>{ROLE_LABELS[u.role]}</Badge>
                {u.status === 'suspended' && <Badge tone="red">Nonaktif</Badge>}
              </div>
              <p className="text-sm text-[var(--color-text-muted)]">
                {formatPhone(u.phone)} · {u.lastLoginAt ? `masuk ${formatRelative(u.lastLoginAt)}` : 'belum pernah masuk'}
              </p>
            </div>
            <UserRowActions userId={u.id} name={u.name} role={u.role} status={u.status} isSelf={u.id === me.id} />
          </div>
        ))}
      </Card>
    </div>
  );
}
