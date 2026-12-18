// Creates the local PostgreSQL cluster, the app role and the database, then
// writes DATABASE_URL to .env.local. Safe to run again: it skips what exists.
//   npm run db:init
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, appendFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { ENV_FILE, PG_PORT, PGDATA, isRunning, loadEnv, run, startServer } from './db/common.mjs';

const secret = () => randomBytes(24).toString('base64url');

function setEnv(updates) {
  let text = existsSync(ENV_FILE) ? readFileSync(ENV_FILE, 'utf8') : '';
  for (const [key, value] of Object.entries(updates)) {
    const line = `${key}=${value}`;
    const re = new RegExp(`^${key}=.*$`, 'm');
    text = re.test(text) ? text.replace(re, line) : `${text}${text && !text.endsWith('\n') ? '\n' : ''}${line}\n`;
  }
  writeFileSync(ENV_FILE, text);
}

const env = loadEnv();

if (!existsSync(join(PGDATA, 'PG_VERSION'))) {
  const superPassword = secret();
  const dir = mkdtempSync(join(tmpdir(), 'coopera-pg-'));
  const pwfile = join(dir, 'pw');
  writeFileSync(pwfile, superPassword);
  try {
    console.log('Creating the database cluster…');
    const res = run('initdb', ['-D', PGDATA, '-U', 'postgres', '-A', 'scram-sha-256', `--pwfile=${pwfile}`, '-E', 'UTF8', '--locale=C']);
    if (res.status !== 0) throw new Error('initdb failed');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  // Only this computer can connect; the website talks to the database locally.
  appendFileSync(
    join(PGDATA, 'postgresql.conf'),
    `\n# Coopera\nlisten_addresses = '127.0.0.1'\nport = ${PG_PORT}\nmax_connections = 50\ntimezone = 'Asia/Jakarta'\n`,
  );
  setEnv({ PG_SUPERUSER_PASSWORD: superPassword });
  env.PG_SUPERUSER_PASSWORD = superPassword;
}

startServer();
if (!isRunning()) throw new Error('PostgreSQL is not running.');

const superEnv = { PGPASSWORD: env.PG_SUPERUSER_PASSWORD };
const psql = (sql, db = 'postgres') =>
  run('psql', ['-h', '127.0.0.1', '-p', String(PG_PORT), '-U', 'postgres', '-d', db, '-v', 'ON_ERROR_STOP=1', '-tAc', sql], {
    env: superEnv,
    quiet: true,
  });

const roleExists = psql("SELECT 1 FROM pg_roles WHERE rolname = 'coopera_app'").stdout.trim() === '1';
let appPassword = env.DATABASE_URL ? new URL(env.DATABASE_URL).password : '';
if (!roleExists || !appPassword) {
  appPassword = secret();
  const verb = roleExists ? 'ALTER' : 'CREATE';
  const res = psql(`${verb} ROLE coopera_app LOGIN PASSWORD '${appPassword}'`);
  if (res.status !== 0) throw new Error(res.stderr);
}

const dbExists = psql("SELECT 1 FROM pg_database WHERE datname = 'coopera'").stdout.trim() === '1';
if (!dbExists) {
  for (const sql of [
    "CREATE DATABASE coopera OWNER coopera_app ENCODING 'UTF8'",
    'REVOKE ALL ON DATABASE coopera FROM PUBLIC',
    'GRANT CONNECT, TEMPORARY ON DATABASE coopera TO coopera_app',
  ]) {
    const res = psql(sql);
    if (res.status !== 0) throw new Error(res.stderr);
  }
  const res = psql('ALTER SCHEMA public OWNER TO coopera_app; REVOKE ALL ON SCHEMA public FROM PUBLIC;', 'coopera');
  if (res.status !== 0) throw new Error(res.stderr);
}

setEnv({ DATABASE_URL: `postgres://coopera_app:${appPassword}@127.0.0.1:${PG_PORT}/coopera` });
console.log(`Database ready on 127.0.0.1:${PG_PORT} (database "coopera"). DATABASE_URL written to .env.local.`);
