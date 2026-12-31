// Currency: BTSE Economy keeps each balance in parp_bank/vault/<user>.txt as "primary=<n>".
import fs from 'node:fs';
import path from 'node:path';
import chokidar from 'chokidar';
import { sleep } from '../lib/files.js';
import { isSafeName } from '../lib/safe.js';

const BALANCE = /^([ \t]*primary=\s*)(\d+)/m;

export function readBalance(content) {
  const match = content.match(BALANCE);
  return match ? Number(match[2]) : null;
}

// Returns the new file content and balance. Everything else in the file is kept.
export function withdraw(content, price) {
  if (!Number.isInteger(price) || price < 0) throw new Error('Invalid price.');
  const balance = readBalance(content);
  if (balance === null) throw new Error('Invalid bank file format.');
  if (balance < price) throw new Error(`Insufficient funds. Has ${balance}, Needs ${price}`);
  const newBalance = balance - price;
  return { newBalance, content: content.replace(BALANCE, (_, prefix) => `${prefix}${newBalance}`) };
}

export function vaultFile(vaultDir, username) {
  if (!isSafeName(username)) throw new Error('Unsafe username.');
  return path.join(vaultDir, `${username}.txt`);
}

export function createVault({ config, supabase, linkedUsers }) {
  async function processFile(file) {
    if (!file.endsWith('.txt')) return;
    await sleep(500);
    const username = path.basename(file, '.txt');
    if (!linkedUsers.has(username) || !fs.existsSync(file)) return;
    const balance = readBalance(fs.readFileSync(file, 'utf-8'));
    if (balance === null) return;

    const { error } = await supabase.from('profiles').update({ pulps: balance }).eq('pz_username', username);
    if (error) console.error(`[VAULT ERROR] ${username}: ${error.message}`);
    else console.log(`[VAULT] ${username}: ${balance} credits`);
  }

  return {
    sync: (username) => processFile(vaultFile(config.vaultDir, username)),
    start() {
      const watcher = chokidar.watch(config.vaultDir, { depth: 1 });
      const run = (file) => processFile(file).catch((err) => console.error(`[VAULT ERROR] ${err.message}`));
      watcher.on('add', run).on('change', run);
      return () => watcher.close();
    },
  };
}
