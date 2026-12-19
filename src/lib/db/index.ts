import 'server-only';

import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import * as schema from './schema';

export type Database = NodePgDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

// One pool per server process; the global survives hot reloads in development.
const globalForDb = globalThis as unknown as { coopPool?: Pool; coopDb?: Database };

function createPool(): Pool {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is not set. Run `npm run db:init` first.');
  return new Pool({
    connectionString: url,
    max: process.env.VERCEL === '1' ? 3 : 10,
    idleTimeoutMillis: process.env.VERCEL === '1' ? 10_000 : 30_000,
    connectionTimeoutMillis: 10_000,
    allowExitOnIdle: true,
  });
}

function getDb(): Database {
  if (globalForDb.coopDb) return globalForDb.coopDb;
  const pool = globalForDb.coopPool ?? createPool();
  const instance = drizzle(pool, { schema });
  globalForDb.coopPool = pool;
  globalForDb.coopDb = instance;
  return instance;
}

export const db: Database = new Proxy({} as Database, {
  get(_target, prop) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});

export { schema };
