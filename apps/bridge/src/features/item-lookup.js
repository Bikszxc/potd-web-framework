// Item lookup: asks the ItemLookup mod about one item at a time and stores the answer in pz_items.
import fs from 'node:fs';
import { sleep, removeFile, watchForFile } from '../lib/files.js';
import { subscribe } from '../lib/realtime.js';
import { isSafeName } from '../lib/safe.js';
import { fetchIconFromWiki, findIconInWorkshop } from './icons.js';

const TABLE = 'item_processing_queue';

export function startItemLookup({ config, supabase }) {
  fs.mkdirSync(config.itemLookupDir, { recursive: true });
  const queue = []; // the first entry is the one the game is working on
  let waiting = false;

  const finish = (id, status, error = null) => supabase.from(TABLE)
    .update({ status, error, processed_at: new Date().toISOString() }).eq('id', id);

  async function next() {
    waiting = false;
    while (queue.length > 0 && !waiting) {
      const { id, item_id } = queue[0];
      try {
        if (!isSafeName(item_id) || /\s/.test(item_id)) throw new Error('Invalid item ID');
        removeFile(config.itemLookupResponse);
        fs.writeFileSync(config.itemLookupRequest, item_id);
        waiting = true;
        console.log(`[ITEM-LOOKUP] Asked the game about ${item_id}`);
      } catch (err) {
        console.error(`[ITEM-LOOKUP ERROR] ${err.message}`);
        queue.shift();
        await finish(id, 'FAILED', err.message);
      }
    }
  }

  async function enqueue(row) {
    if (!['PENDING', 'PROCESSING'].includes(row.status) || queue.some((q) => q.id === row.id)) return;
    queue.push({ id: row.id, item_id: row.item_id });
    await supabase.from(TABLE).update({ status: 'PROCESSING' }).eq('id', row.id);
    if (!waiting) await next();
  }

  async function catchUp() {
    const { data, error } = await supabase.from(TABLE).select('*')
      .in('status', ['PENDING', 'PROCESSING']).order('created_at');
    if (error) throw new Error(error.message);
    for (const row of data) await enqueue(row);
  }

  async function uploadIcon(itemId, iconName) {
    if (!iconName) return null;
    const icon = findIconInWorkshop(config.workshopDir, iconName) ?? await fetchIconFromWiki(iconName);
    if (!icon) {
      console.log(`[ITEM-LOOKUP] No icon found for ${itemId}`);
      return null;
    }
    const bucket = supabase.storage.from('item-icons');
    const { error } = await bucket.upload(`${itemId}.png`, icon, { contentType: 'image/png', upsert: true });
    if (error) {
      console.error(`[ITEM-LOOKUP ERROR] Icon upload failed: ${error.message}`);
      return null;
    }
    return bucket.getPublicUrl(`${itemId}.png`).data.publicUrl;
  }

  async function processResponse() {
    await sleep(1000);
    if (!waiting || !fs.existsSync(config.itemLookupResponse)) return;
    let response;
    try {
      response = JSON.parse(fs.readFileSync(config.itemLookupResponse, 'utf-8'));
    } catch {
      return; // still being written
    }
    const current = queue[0];
    waiting = false; // a second event for the same file stops at the check above

    try {
      if (response.error) throw new Error(response.error);
      // Happens when the request leaves out the module: "Axe" is answered as "Base.Axe".
      if (response.item_id !== current.item_id) throw new Error(`Use the full item ID: ${response.item_id}`);
      const { error } = await supabase.from('pz_items').upsert({
        item_id: response.item_id,
        display_name: response.display_name || null,
        icon_url: await uploadIcon(response.item_id, response.icon_name),
        item_type: response.item_type || null,
        weight: response.weight || null,
        categories: Array.isArray(response.categories) ? response.categories : [],
        extra_data: response.extra_data || {},
        updated_at: new Date().toISOString(),
      }, { onConflict: 'item_id' });
      if (error) throw new Error(error.message);
      await finish(current.id, 'COMPLETED');
      console.log(`[ITEM-LOOKUP] Stored ${current.item_id}`);
    } catch (err) {
      console.error(`[ITEM-LOOKUP ERROR] ${err.message}`);
      await finish(current.id, 'FAILED', err.message);
    }
    removeFile(config.itemLookupRequest);
    removeFile(config.itemLookupResponse);
    queue.shift();
    await next();
  }

  const stopWatching = watchForFile(config.itemLookupDir, 'response.json',
    () => processResponse().catch((err) => console.error(`[ITEM-LOOKUP ERROR] ${err.message}`)));
  const unsubscribe = subscribe(supabase, { table: TABLE, event: 'INSERT', onRow: enqueue, onConnected: catchUp });
  return async () => { await stopWatching(); await unsubscribe(); };
}
