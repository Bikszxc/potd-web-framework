// Player stats: reads StatsCollector/players/<user>/<user>.json into player_stats.
import fs from 'node:fs';
import path from 'node:path';
import chokidar from 'chokidar';
import { sleep } from '../lib/files.js';
import { isSafeName } from '../lib/safe.js';

const SETTLE_MS = 1000; // let the game finish writing

export function findStatsFile(statsDir, username) {
  if (!isSafeName(username)) return null;
  const folder = path.join(statsDir, username);
  for (const file of [path.join(statsDir, `${username}.json`), path.join(folder, `${username}.json`)]) {
    if (fs.existsSync(file)) return file;
  }
  if (fs.existsSync(folder) && fs.statSync(folder).isDirectory()) {
    const found = fs.readdirSync(folder).find((name) => name.endsWith('.json'));
    if (found) return path.join(folder, found);
  }
  return null;
}

export function createStats({ config, supabase, linkedUsers }) {
  async function processFile(file) {
    if (!file.endsWith('.json')) return;
    await sleep(SETTLE_MS);
    if (!fs.existsSync(file)) return;

    let stats;
    try {
      stats = JSON.parse(fs.readFileSync(file, 'utf-8'));
    } catch {
      return; // still being written; the next change event retries
    }

    const username = stats.username || path.basename(file, '.json');
    if (!linkedUsers.has(username)) return;

    const { error } = await supabase
      .from('player_stats')
      .upsert({ username, data: stats, updated_at: new Date().toISOString() }, { onConflict: 'username' });
    if (error) {
      console.error(`[STATS ERROR] ${username}: ${error.message}`);
      return;
    }
    console.log(`[STATS] ${username} updated.`);
    fs.rmSync(file, { force: true });
  }

  return {
    async sync(username) {
      const file = findStatsFile(config.statsDir, username);
      if (file) await processFile(file);
      return Boolean(file);
    },
    start() {
      const watcher = chokidar.watch(config.statsDir, { depth: 3 });
      const run = (file) => processFile(file).catch((err) => console.error(`[STATS ERROR] ${err.message}`));
      watcher.on('add', run).on('change', run);
      return () => watcher.close();
    },
  };
}
