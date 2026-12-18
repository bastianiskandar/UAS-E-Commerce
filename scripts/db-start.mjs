// Starts (or stops with --stop) the local PostgreSQL server.
//   npm run db:start
//   npm run db:stop
import { PG_PORT, isRunning, run, startServer, PGDATA } from './db/common.mjs';

if (process.argv.includes('--stop')) {
  if (!isRunning()) {
    console.log('PostgreSQL is not running.');
  } else {
    run('pg_ctl', ['stop', '-D', PGDATA, '-m', 'fast', '-w']);
  }
} else {
  const started = startServer();
  console.log(started ? `PostgreSQL started on 127.0.0.1:${PG_PORT}.` : `PostgreSQL is already running on 127.0.0.1:${PG_PORT}.`);
}
