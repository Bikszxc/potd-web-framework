// Marketplace purchases: takes the price from the player's in-game bank, then grants the item.
// The database fills in price, type and username itself, so the row can be trusted.
import fs from 'node:fs';
import { claimRow, subscribe } from '../lib/realtime.js';
import { sleep } from '../lib/files.js';
import { vaultFile, withdraw } from './vault.js';

const TABLE = 'marketplace_transactions';

export function startMarketplace({ config, supabase }) {
  async function grant(tx) {
    const items = [tx.item_id];
    if (tx.item_type === 'bundle') {
      const { data, error } = await supabase
        .from('marketplace_bundle_contents').select('item_id').eq('bundle_id', tx.item_id);
      if (error) throw new Error(error.message);
      items.push(...data.map((row) => row.item_id));
    }
    const { error } = await supabase
      .from('user_inventory')
      .upsert(items.map((item_id) => ({ user_id: tx.user_id, item_id })), { onConflict: 'user_id,item_id' });
    if (error) throw new Error(error.message);
  }

  async function handle(tx) {
    if (tx.status !== 'PENDING') return;
    if (!await claimRow(supabase, TABLE, tx.id, { status: 'PENDING' }, { status: 'PROCESSING' })) return;
    console.log(`[MARKETPLACE] ${tx.pz_username} wants ${tx.item_type} ${tx.item_id} (${tx.price} credits)`);

    try {
      const file = vaultFile(config.vaultDir, tx.pz_username);
      await sleep(200);
      if (!fs.existsSync(file)) throw new Error('Bank account not found.');
      const { newBalance, content } = withdraw(fs.readFileSync(file, 'utf-8'), tx.price);
      if (tx.price > 0) fs.writeFileSync(file, content);

      try {
        await grant(tx);
      } catch (err) {
        console.error(`[MARKETPLACE CRITICAL] ${tx.id}: money taken but the item was not granted: ${err.message}`);
        throw new Error('Payment success but Item Grant failed. Contact Admin.');
      }

      await supabase.from(TABLE)
        .update({ status: 'COMPLETED', processed_at: new Date().toISOString() }).eq('id', tx.id);
      await supabase.from('profiles').update({ pulps: newBalance }).eq('id', tx.user_id);
      await supabase.rpc('increment_item_purchase_count', { item_uuid: tx.item_id });
      console.log(`[MARKETPLACE] ${tx.id} completed. New balance: ${newBalance}`);
    } catch (err) {
      console.error(`[MARKETPLACE ERROR] ${tx.id}: ${err.message}`);
      await supabase.from(TABLE)
        .update({ status: 'FAILED', error: err.message, processed_at: new Date().toISOString() }).eq('id', tx.id);
    }
  }

  async function catchUp() {
    const { data, error } = await supabase.from(TABLE).select('*').eq('status', 'PENDING').order('created_at');
    if (error) throw new Error(error.message);
    for (const tx of data) await handle(tx);
  }

  return subscribe(supabase, { table: TABLE, event: 'INSERT', onRow: handle, onConnected: catchUp });
}
