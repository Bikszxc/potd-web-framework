// Pass rewards: before delivering an item, asks the ItemProcessor mod whether the player is
// online and has room. Requests are collected for 2 seconds and sent as one batch.
import fs from 'node:fs';
import { sleep, removeFile, watchForFile } from '../lib/files.js';
import { claimRow, subscribe } from '../lib/realtime.js';
import { isSafeName } from '../lib/safe.js';

const TABLE = 'item_delivery_queue';
const FLUSH_DELAY_MS = 2000;

export function startDeliveryValidator({ config, supabase }, { timeoutMs = 30_000 } = {}) {
  fs.mkdirSync(config.validatorDir, { recursive: true });
  let buffer = [];   // waiting to be sent
  let inFlight = []; // sent, waiting for the game to answer
  let flushTimer = null;
  let timeoutTimer = null;
  let recovered = false;

  const fail = (row, error) => supabase.from(TABLE)
    .update({ status: 'FAILED', error, processed_at: new Date().toISOString() }).eq('id', row.id);

  function scheduleFlush(delay = FLUSH_DELAY_MS) {
    clearTimeout(flushTimer);
    flushTimer = setTimeout(() => flush().catch((err) => console.error(`[VALIDATOR ERROR] ${err.message}`)), delay);
  }

  async function flush() {
    if (buffer.length === 0) return;
    if (inFlight.length > 0) return scheduleFlush();
    inFlight = buffer;
    buffer = [];

    const request = inFlight.map((row) => ({
      request_id: row.id, username: row.pz_username, item_id: row.item_id, count: row.item_count || 1,
    }));
    try {
      removeFile(config.validatorResponse); // an old answer must not match a new request
      fs.writeFileSync(config.validatorRequest, JSON.stringify(request));
      console.log(`[VALIDATOR] Asked the game about ${request.length} delivery(ies)`);
      timeoutTimer = setTimeout(expire, timeoutMs);
    } catch (err) {
      const rows = inFlight;
      inFlight = [];
      for (const row of rows) await fail(row, err.message);
    }
  }

  async function expire() {
    const rows = inFlight;
    inFlight = [];
    removeFile(config.validatorRequest);
    console.error(`[VALIDATOR] No answer from the game after ${timeoutMs / 1000}s. Is ItemProcessor running?`);
    for (const row of rows) await fail(row, 'BRIDGE_TIMEOUT');
    if (buffer.length > 0) scheduleFlush(500);
  }

  async function handle(row) {
    if (row.status !== 'PENDING') return;
    if (!await claimRow(supabase, TABLE, row.id, { status: 'PENDING' }, { status: 'VALIDATING' })) return;
    if (!isSafeName(row.pz_username) || !isSafeName(row.item_id)) {
      console.error(`[VALIDATOR ERROR] ${row.id}: unsafe username or item ID`);
      return fail(row, 'INVALID_REQUEST');
    }
    buffer.push(row);
    scheduleFlush();
  }

  async function catchUp() {
    if (!recovered) {
      recovered = true;
      // Left over from a crash. Failing them lets the player claim again.
      const mine = new Set([...buffer, ...inFlight].map((row) => row.id));
      const { data } = await supabase.from(TABLE).select('id').in('status', ['VALIDATING', 'VALIDATED']);
      for (const row of data ?? []) if (!mine.has(row.id)) await fail(row, 'BRIDGE_RESTARTED');
    }
    const { data, error } = await supabase.from(TABLE).select('*').eq('status', 'PENDING').order('created_at');
    if (error) throw new Error(error.message);
    for (const row of data) await handle(row);
  }

  async function processResponse() {
    await sleep(1000);
    if (inFlight.length === 0 || !fs.existsSync(config.validatorResponse)) return;
    let responses;
    try {
      responses = JSON.parse(fs.readFileSync(config.validatorResponse, 'utf-8'));
    } catch {
      return; // still being written; the timeout still applies
    }
    if (!Array.isArray(responses)) {
      console.error('[VALIDATOR ERROR] The response is not a list');
      return;
    }
    clearTimeout(timeoutTimer);
    const rows = inFlight;
    inFlight = [];
    removeFile(config.validatorRequest);
    removeFile(config.validatorResponse);

    const byId = new Map(responses.map((res) => [res.request_id, res]));
    for (const row of rows) {
      const res = byId.get(row.id);
      if (!res?.valid) {
        const reason = res ? (res.error || 'UNKNOWN') : 'NO_RESPONSE';
        console.log(`[VALIDATOR] ${row.pz_username} cannot receive ${row.item_id}: ${reason}`);
        await fail(row, reason);
        continue;
      }
      // Queues the delivery and records the claim in one transaction.
      const { error } = await supabase.rpc('complete_item_delivery', { p_queue_id: row.id });
      if (error) {
        console.error(`[VALIDATOR ERROR] ${row.id}: ${error.message}`);
        await fail(row, 'GRANT_ERROR');
      } else {
        console.log(`[VALIDATOR] ${row.pz_username} gets ${row.item_id}`);
      }
    }
    if (buffer.length > 0) scheduleFlush(500);
  }

  const stopWatching = watchForFile(config.validatorDir, 'response.json',
    () => processResponse().catch((err) => console.error(`[VALIDATOR ERROR] ${err.message}`)));
  const unsubscribe = subscribe(supabase, { table: TABLE, event: 'INSERT', onRow: handle, onConnected: catchUp });
  return async () => {
    clearTimeout(flushTimer);
    clearTimeout(timeoutTimer);
    await stopWatching();
    await unsubscribe();
  };
}
