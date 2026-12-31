// Deliveries to the game: appends "TYPE|USERNAME|DATA" lines to tebex_incoming.txt, which
// the ItemProcessor mod reads. Rows come from tebex_queue (store, pass rewards, milestones).
import fs from 'node:fs';
import { claimRow, subscribe } from '../lib/realtime.js';
import { isSafeData, isSafeName } from '../lib/safe.js';

const TYPES = ['ITEM', 'ROLE', 'MONEY', 'WEAPON'];

export function formatInboxLine(type, username, data) {
  if (!TYPES.includes(type)) throw new Error(`Unknown delivery type: ${JSON.stringify(type)}`);
  if (!isSafeName(username)) throw new Error('Unsafe username in delivery');
  if (!isSafeData(String(data))) throw new Error('Unsafe data in delivery');
  return `${type}|${username}|${data}\n`;
}

export function createGameInbox({ config, supabase }) {
  // Appends, so lines the game has not read yet are kept.
  function send(type, username, data) {
    try {
      fs.appendFileSync(config.inbox, formatInboxLine(type, username, data));
      console.log(`[INBOX] Queued ${type} for ${username}: ${data}`);
      return true;
    } catch (err) {
      console.error(`[INBOX ERROR] ${err.message}`);
      return false;
    }
  }

  async function handle(row) {
    if (row.processed) return;
    // Claim before writing: a crash in between can lose a delivery, but never repeat one.
    if (!await claimRow(supabase, 'tebex_queue', row.id, { processed: false }, { processed: true })) return;
    try {
      fs.appendFileSync(config.inbox, formatInboxLine(row.command_type, row.username, row.command_data));
      console.log(`[INBOX] Queued ${row.command_type} for ${row.username}: ${row.command_data}`);
    } catch (err) {
      console.error(`[INBOX ERROR] Row ${row.id}: ${err.message}`);
      // A file error is worth retrying on the next start. Unsafe input never is.
      if (err.code) await supabase.from('tebex_queue').update({ processed: false }).eq('id', row.id);
    }
  }

  async function catchUp() {
    const { data, error } = await supabase.from('tebex_queue').select('*').eq('processed', false).order('id');
    if (error) throw new Error(error.message);
    for (const row of data) await handle(row);
  }

  return {
    send,
    start: () => subscribe(supabase, { table: 'tebex_queue', event: 'INSERT', onRow: handle, onConnected: catchUp }),
  };
}
