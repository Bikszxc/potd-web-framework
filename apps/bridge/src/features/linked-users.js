// Account linking, website to game: writes POTD_LinkedUsers.txt, one username per line.
import fs from 'node:fs';
import { subscribe } from '../lib/realtime.js';
import { isSafeName } from '../lib/safe.js';

const REFRESH_MS = 60_000;

export function createLinkedUsers({ config, supabase }) {
  let users = new Set();

  async function refresh() {
    const { data, error } = await supabase.from('profiles').select('pz_username').eq('is_linked', true);
    if (error) {
      console.error(`[SYNC ERROR] ${error.message}`);
      return;
    }
    users = new Set(data.map((row) => row.pz_username).filter(isSafeName));
    fs.writeFileSync(config.linkedUsers, [...users].join('\n'));
  }

  return {
    has: (username) => users.has(username),
    list: () => [...users],
    refresh,
    async start(onLinked) {
      await refresh();
      const timer = setInterval(refresh, REFRESH_MS);
      const unsubscribe = subscribe(supabase, {
        table: 'profiles',
        event: 'UPDATE',
        // Supabase does not send the previous is_linked value, so compare with what we know.
        async onRow(row) {
          if (!row.is_linked || !isSafeName(row.pz_username) || users.has(row.pz_username)) return;
          console.log(`[REALTIME] ${row.pz_username} linked their account. Syncing...`);
          await refresh();
          await onLinked(row.pz_username);
        },
      });
      return async () => { clearInterval(timer); await unsubscribe(); };
    },
  };
}
