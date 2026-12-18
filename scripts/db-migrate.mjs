// Applies the SQL migrations in /drizzle that have not run yet, each in its
// own transaction. The portable launcher runs this before starting the site.
//   npm run db:migrate
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import pg from 'pg';

const here = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS = process.env.MIGRATIONS_DIR || resolve(here, '..', 'drizzle');

async function loadUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const { loadEnv } = await import('./db/common.mjs');
  return loadEnv().DATABASE_URL;
}

const url = await loadUrl();
if (!url) {
  console.error('DATABASE_URL is not set. Run `npm run db:init` first.');
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  await client.query(`CREATE TABLE IF NOT EXISTS _migrations (
    name text PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`);
  const done = new Set((await client.query('SELECT name FROM _migrations')).rows.map((r) => r.name));
  const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort();
  let applied = 0;
  for (const file of files) {
    if (done.has(file)) continue;
    const statements = readFileSync(join(MIGRATIONS, file), 'utf8')
      .split('--> statement-breakpoint')
      .map((s) => s.trim())
      .filter(Boolean);
    await client.query('BEGIN');
    try {
      for (const sql of statements) await client.query(sql);
      await client.query('INSERT INTO _migrations (name) VALUES ($1)', [file]);
      await client.query('COMMIT');
      applied += 1;
      console.log(`Applied ${file}`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw new Error(`Migration ${file} failed: ${err.message}`);
    }
  }
  console.log(applied ? `${applied} migration(s) applied.` : 'Database is up to date.');
} finally {
  await client.end();
}
