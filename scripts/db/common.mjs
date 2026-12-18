// Shared helpers for the local PostgreSQL scripts (init, start, stop, migrate, seed).
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const PG_BIN = process.env.PG_BIN || join(ROOT, 'tools', 'postgres', 'pgsql', 'bin');
export const PGDATA = process.env.PGDATA || join(ROOT, 'tools', 'postgres', 'data');
export const PG_PORT = Number(process.env.PG_PORT || 5433);
export const PG_LOG = process.env.PG_LOG || join(ROOT, 'tools', 'postgres', 'postgres.log');
export const ENV_FILE = join(ROOT, '.env.local');

export function bin(name) {
  const exe = join(PG_BIN, process.platform === 'win32' ? `${name}.exe` : name);
  if (!existsSync(exe)) {
    throw new Error(`PostgreSQL binary not found: ${exe}\nPut the PostgreSQL binaries in tools/postgres/pgsql (see README).`);
  }
  return exe;
}

export function run(name, args, { env, quiet = false } = {}) {
  const res = spawnSync(bin(name), args, {
    stdio: quiet ? 'pipe' : 'inherit',
    env: { ...process.env, ...env },
    encoding: 'utf8',
  });
  if (res.error) throw res.error;
  return res;
}

/** Reads KEY=VALUE pairs from .env.local (and the process env, which wins). */
export function loadEnv(file = ENV_FILE) {
  const out = {};
  if (existsSync(file)) {
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)$/);
      if (m) out[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
    }
  }
  return { ...out, ...process.env };
}

export function isRunning() {
  const res = run('pg_ctl', ['status', '-D', PGDATA], { quiet: true });
  return res.status === 0;
}

export function startServer() {
  if (isRunning()) return false;
  // The server process outlives pg_ctl; it must not inherit our stdout/stderr, or
  // whoever reads them (a terminal pipe, the launcher) waits forever.
  const res = spawnSync(bin('pg_ctl'), ['start', '-w', '-t', '60', '-D', PGDATA, '-l', PG_LOG], { stdio: 'ignore' });
  if (res.error) throw res.error;
  if (res.status !== 0) throw new Error(`PostgreSQL did not start. See ${PG_LOG}`);
  return true;
}
