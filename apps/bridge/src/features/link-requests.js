// Account linking, game to website: reads codes from POTD_LinkRequest.txt into pending_links.
import fs from 'node:fs';
import chokidar from 'chokidar';
import { isSafeName } from '../lib/safe.js';

// Each line looks like "ts=1700000000;user=alice;steam=7656...;code=ABC123". Unknown keys are ignored.
export function parseLinkRequests(content) {
  const byUser = new Map(); // the newest code per player wins
  for (const line of content.split(/\r?\n/)) {
    const fields = {};
    for (const part of line.split(';')) {
      const [key, value] = part.split('=');
      if (key && value) fields[key.trim()] = value.trim();
    }
    if (!fields.user || !fields.code) continue;
    if (!isSafeName(fields.user)) {
      console.error('[LINK] Ignored a request with an unsafe username.');
      continue;
    }
    byUser.set(fields.user, fields.code);
  }
  return [...byUser].map(([username, link_code]) => ({ username, link_code }));
}

export function startLinkRequests({ config, supabase }) {
  async function processFile() {
    if (!fs.existsSync(config.linkRequests)) return;
    const content = fs.readFileSync(config.linkRequests, 'utf-8');
    if (!content.trim()) return;
    fs.writeFileSync(config.linkRequests, '');

    const now = new Date().toISOString();
    const rows = parseLinkRequests(content).map((row) => ({ ...row, created_at: now }));
    if (rows.length === 0) return;

    const { error } = await supabase.from('pending_links').upsert(rows, { onConflict: 'username' });
    // On failure the player simply asks for a new code in-game.
    if (error) console.error(`[LINK ERROR] ${error.message}`);
    else console.log(`[LINK] Sent ${rows.length} link code(s) to the database.`);
  }

  const watcher = chokidar.watch(config.linkRequests);
  const run = () => processFile().catch((err) => console.error(`[LINK ERROR] ${err.message}`));
  watcher.on('add', run).on('change', run);
  return () => watcher.close();
}
