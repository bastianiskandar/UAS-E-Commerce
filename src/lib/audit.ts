import 'server-only';

import { db, schema, type Tx } from '@/lib/db';
import { clientInfo } from '@/lib/request';

/** Security and admin trail: who did what, from where. Never throws into the caller. */
export async function logAudit(
  entry: {
    actorId: string | null;
    action: string;
    entity?: string | undefined;
    entityId?: string | undefined;
    details?: Record<string, unknown> | undefined;
  },
  tx?: Tx,
): Promise<void> {
  try {
    const { ip } = await clientInfo();
    await (tx ?? db).insert(schema.auditLogs).values({
      actorId: entry.actorId,
      action: entry.action,
      entity: entry.entity ?? null,
      entityId: entry.entityId ?? null,
      details: entry.details ?? null,
      ip,
    });
  } catch (err) {
    console.error('[audit] could not record', entry.action, err);
  }
}
