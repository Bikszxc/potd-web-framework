// Runs the database tests.
//
//   npm test                      starts a throwaway Postgres, applies stubs + migrations + seed
//   DATABASE_URL=... npm test     uses a running local Supabase that already has the migrations
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = join(here, '..');
let url = process.env.DATABASE_URL;
let server;
let dataDir;

if (!url) {
  const { default: EmbeddedPostgres } = await import('embedded-postgres');
  const port = Number(process.env.TEST_PG_PORT || 54339);
  dataDir = mkdtempSync(join(tmpdir(), 'potd-db-'));
  server = new EmbeddedPostgres({
    databaseDir: dataDir, port, user: 'postgres', password: 'postgres', persistent: false,
    initdbFlags: ['--encoding=UTF8', '--locale=C'], onLog() {}, onError() {},
  });
  await server.initialise();
  await server.start();
  url = `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`;

  const db = new pg.Client({ connectionString: url });
  await db.connect();
  const migrations = readdirSync(join(root, 'migrations')).sort().map((f) => join(root, 'migrations', f));
  for (const file of [join(here, 'stubs.sql'), ...migrations, join(root, 'seed.sql')]) {
    try {
      await db.query(readFileSync(file, 'utf8'));
      console.log(`applied ${file.slice(root.length)}`);
    } catch (e) {
      console.error(`FAILED ${file}: ${e.message}`, e.where ?? '', e.position ?? '');
      process.exitCode = 1;
      break;
    }
  }
  await db.end();
}

if (!process.exitCode) {
  const tests = readdirSync(here).filter((f) => f.endsWith('.test.mjs')).map((f) => join(here, f));
  const r = spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...tests], {
    stdio: 'inherit', env: { ...process.env, DATABASE_URL: url },
  });
  process.exitCode = r.status ?? 1;
}
if (server) {
  await server.stop();
  rmSync(dataDir, { recursive: true, force: true });
}
process.exit();
