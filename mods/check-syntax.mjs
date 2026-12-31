// Parses every Lua file with Lua 5.1 rules, the version Project Zomboid uses.
// From the repo root: npm install --no-save luaparse && node mods/check-syntax.mjs
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const luaparse = createRequire(join(process.cwd(), 'x.js'))('luaparse');
const root = fileURLToPath(new URL('.', import.meta.url));
const files = readdirSync(root, { recursive: true }).filter((file) => file.endsWith('.lua'));
let failed = 0;
for (const file of files) {
  try {
    luaparse.parse(readFileSync(join(root, file), 'utf8'), { luaVersion: '5.1' });
  } catch (err) {
    failed += 1;
    console.error(`${file}: ${err.message}`);
  }
}
console.log(`${files.length - failed} of ${files.length} Lua files parse.`);
process.exit(failed ? 1 : 0);
