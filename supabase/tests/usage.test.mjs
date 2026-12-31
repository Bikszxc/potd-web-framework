// Every table, function and bucket the apps mention must exist in the migrated database.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const apps = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', 'apps');
const files = readdirSync(apps, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && /\.(tsx?|[mc]?js)$/.test(f.name) && !/node_modules|\.next/.test(f.parentPath))
  .map((f) => readFileSync(join(f.parentPath, f.name), 'utf8'));
const find = (re) => [...new Set(files.flatMap((s) => [...s.matchAll(re)].map((m) => m[1])))];

let db;
before(async () => { db = new pg.Client({ connectionString: process.env.DATABASE_URL }); await db.connect(); });
after(() => db.end());
const missing = async (names, sql) => {
  const have = new Set((await db.query(sql)).rows.map((r) => r.n));
  return names.filter((n) => !have.has(n));
};

test('tables', async () => {
  const names = find(/(?<!storage\s*)\.from\(\s*['"`]([\w-]+)['"`]/g).filter((n) => !/^(avatars|covers|item-icons)$/.test(n));
  assert.ok(names.length > 30);
  assert.deepEqual(await missing(names, `select tablename n from pg_tables where schemaname = 'public'`), []);
});
test('functions', async () => {
  const names = find(/\.rpc\(\s*['"`](\w+)['"`]/g);
  assert.ok(names.length > 15);
  assert.deepEqual(await missing(names, `select proname n from pg_proc where pronamespace = 'public'::regnamespace`), []);
});
test('buckets', async () => {
  const names = find(/storage\s*\.from\(\s*['"`]([\w-]+)['"`]/g);
  assert.ok(names.length > 2);
  assert.deepEqual(await missing(names, `select id n from storage.buckets`), []);
});
