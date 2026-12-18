import { asc, eq, sql } from 'drizzle-orm';
import type { Metadata } from 'next';
import type React from 'react';

import { FarmerRowActions, NewFarmer } from '@/components/admin/people-forms';
import { Badge, Card, PageHeader } from '@/components/ui/display';
import { requireStaff } from '@/lib/auth/session';
import { db, schema } from '@/lib/db';
import { formatRupiah } from '@/lib/format';
import { formatPhone } from '@/lib/utils/phone';

export const metadata: Metadata = { title: 'Petani' };

export default async function FarmersPage(): Promise<React.JSX.Element> {
  await requireStaff('/admin/petani', 'farmers:manage');
  const rows = await db
    .select({
      id: schema.farmers.id,
      name: schema.farmers.name,
      phone: schema.farmers.phone,
      village: schema.farmers.village,
      notes: schema.farmers.notes,
      isActive: schema.farmers.isActive,
      hasAccount: sql<boolean>`${schema.farmers.userId} is not null`,
      deposits: sql<number>`count(${schema.deposits.id})::int`,
      unpaid: sql<number>`coalesce(sum(${schema.deposits.total}) filter (where ${schema.deposits.payoutStatus} = 'unpaid'), 0)::int`,
    })
    .from(schema.farmers)
    .leftJoin(schema.deposits, eq(schema.deposits.farmerId, schema.farmers.id))
    .groupBy(schema.farmers.id)
    .orderBy(asc(schema.farmers.name));

  return (
    <div>
      <PageHeader title="Petani" description="Petani anggota yang menyetor hasil panen ke koperasi." actions={<NewFarmer />} />
      <Card className="divide-y divide-[var(--color-border)]">
        {rows.map((f) => (
          <div key={f.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-start sm:px-5">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{f.name}</span>
                {!f.isActive && <Badge tone="gray">Nonaktif</Badge>}
                {f.hasAccount && <Badge tone="brand">Punya akun</Badge>}
              </div>
              <p className="text-sm text-[var(--color-text-muted)]">
                {[f.village, f.phone ? formatPhone(f.phone) : null].filter(Boolean).join(' · ') || 'Belum ada data kontak'}
              </p>
              <p className="mt-0.5 text-sm">
                {f.deposits} setoran
                {f.unpaid > 0 && <span className="text-[#92400e]"> · belum dibayar {formatRupiah(f.unpaid)}</span>}
              </p>
            </div>
            <FarmerRowActions
              farmer={{ id: f.id, name: f.name, phone: f.phone ?? '', village: f.village ?? '', notes: f.notes ?? '', isActive: f.isActive }}
            />
          </div>
        ))}
      </Card>
      <p className="mt-3 text-xs text-[var(--color-text-muted)]">
        Agar petani bisa melihat setorannya sendiri, minta ia mendaftar dengan nomor HP yang sama, lalu ubah perannya menjadi Petani di menu Pengguna.
      </p>
    </div>
  );
}
