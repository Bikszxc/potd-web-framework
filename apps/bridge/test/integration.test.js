// Runs the real bridge against a real Supabase and a temp folder. The "game" side is played
// by small stand-ins that read and write the same files the Lua mods do.
//
// Needs a local Supabase with the migrations and seed applied (npx supabase start), and
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { startBridge } from '../src/bridge.js';
import { createConfig } from '../src/config.js';
import { createCommands } from '../src/console.js';

const url = process.env.SUPABASE_URL;
if (!url || !['127.0.0.1', 'localhost'].includes(new URL(url).hostname)) {
  throw new Error('These tests change data, so they only run against a local Supabase.');
}

const ALICE = '22222222-2222-4222-8222-222222222222';
const BOB = '33333333-3333-4333-8333-333333333333';
const NEWBIE = '44444444-4444-4444-8444-444444444444';
const PASS = 'bbbbbbbb-0000-4000-8000-000000000001';
const LEVEL = 'cccccccc-0000-4000-8000-000000000001';
const BORDER = 'dddddddd-0000-4000-8000-000000000001';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pz-'));
const workshop = path.join(root, 'workshop');
const config = createConfig({ ...process.env, PZ_SERVER_PATH: root, STEAM_WORKSHOP_PATH: workshop });
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const VALIDATOR_TIMEOUT = 8000;
let bridge;
let game;
let gameAnswers = true;

const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };
async function until(what, check, ms = 25_000) {
  const end = Date.now() + ms;
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() > end) assert.fail(`timed out waiting for: ${what}`);
    await new Promise((r) => setTimeout(r, 250));
  }
}
const row = async (table, id) => ok(await db.from(table).select('*').eq('id', id).single());

// Stand-in for ItemLookup and PlayerValidator.
function playGame() {
  if (!gameAnswers) return;
  const item = read(config.itemLookupRequest).replace(/\s+/g, '');
  if (item) {
    fs.writeFileSync(config.itemLookupResponse, JSON.stringify(item === 'Base.Nothing'
      ? { item_id: item, error: 'Item not found in ScriptManager' }
      : { item_id: item, display_name: 'Hammer', item_type: 'Weapon', weight: 1, icon_name: 'Hammer', categories: ['Tool'], extra_data: { max_damage: 1 } }));
    fs.writeFileSync(config.itemLookupRequest, '');
  }
  const request = read(config.validatorRequest);
  if (request) {
    fs.writeFileSync(config.validatorRequest, '');
    fs.writeFileSync(config.validatorResponse, JSON.stringify(JSON.parse(request).map((r) => (
      r.username === 'test_alice' ? { request_id: r.request_id, valid: true, error: 'NONE' }
        : { request_id: r.request_id, valid: false, error: 'INVENTORY_FULL' }))));
  }
}

let queuedOffline;
before(async () => {
  fs.mkdirSync(config.vaultDir, { recursive: true });
  fs.writeFileSync(path.join(config.vaultDir, 'test_alice.txt'), 'account_number=1\nprimary=1200\n');
  const icons = path.join(workshop, '123', 'mods', 'SomeMod', 'media', 'textures');
  fs.mkdirSync(icons, { recursive: true });
  fs.writeFileSync(path.join(icons, 'Item_Hammer.png'), Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'));
  fs.writeFileSync(config.linkRequests, '');
  queuedOffline = ok(await db.from('tebex_queue')
    .insert({ username: 'test_bob', command_type: 'MONEY', command_data: '777' }).select('id').single()).id;
  game = setInterval(playGame, 500);
  bridge = await startBridge(config, { validator: { timeoutMs: VALIDATOR_TIMEOUT } });
});
after(async () => {
  clearInterval(game);
  await bridge?.stop();
  fs.rmSync(root, { recursive: true, force: true });
});

test('rows queued while the bridge was offline are delivered', async () => {
  await until('offline row', () => read(config.inbox).includes('MONEY|test_bob|777'));
  assert.equal((await row('tebex_queue', queuedOffline)).processed, true);
});

test('linked users are written for the game', () => {
  const users = read(config.linkedUsers).split('\n');
  assert.ok(users.includes('test_alice') && users.includes('test_bob'));
});

test('account linking, end to end, then stats and balance', async () => {
  // A stats file and vault that exist before linking are ignored until the player links.
  const stats = path.join(config.statsDir, 'new_player', 'new_player.json');
  fs.mkdirSync(path.dirname(stats), { recursive: true });
  fs.writeFileSync(stats, JSON.stringify({ username: 'new_player', hours_survived: 3, kills: { zombies: 9 } }));
  fs.writeFileSync(path.join(config.vaultDir, 'new_player.txt'), 'primary=55\n');
  await new Promise((r) => setTimeout(r, 2500));
  assert.ok(fs.existsSync(stats), 'stats of unlinked players stay on disk');

  fs.appendFileSync(config.linkRequests, `ts=1;user=new_player;steam=1;code=ABC234\r\n`);
  await until('pending link', async () => ok(await db.from('pending_links').select('*').eq('username', 'new_player')).length);
  assert.deepEqual(ok(await db.rpc('claim_link_code', { p_user_id: NEWBIE, p_code: 'ABC234' })), { success: true, username: 'new_player' });

  await until('linked users file', () => read(config.linkedUsers).split('\n').includes('new_player'), 15_000);
  const saved = await until('stats', async () => ok(await db.from('player_stats').select('data').eq('username', 'new_player'))[0]);
  assert.equal(saved.data.kills.zombies, 9);
  await until('stats file removed', () => !fs.existsSync(stats));
  await until('balance', async () => (await row('profiles', NEWBIE)).pulps === 55);
});

test('a changed vault file updates the balance', async () => {
  fs.writeFileSync(path.join(config.vaultDir, 'test_alice.txt'), 'account_number=1\nprimary=1000\n');
  await until('new balance', async () => (await row('profiles', ALICE)).pulps === 1000);
});

test('store deliveries reach the inbox once', async () => {
  const { id } = ok(await db.from('tebex_queue')
    .insert({ username: 'test_alice', command_type: 'ROLE', command_data: 'Supporter' }).select('id').single());
  await until('processed', async () => (await row('tebex_queue', id)).processed);
  await until('inbox line', () => read(config.inbox).includes('ROLE|test_alice|Supporter\n'));
  assert.equal(read(config.inbox).split('ROLE|test_alice|Supporter').length, 2);
});

test('an injected delivery is refused', async () => {
  const { id } = ok(await db.from('tebex_queue')
    .insert({ username: 'x\nMONEY|test_bob|99999', command_type: 'MONEY', command_data: '1' }).select('id').single());
  await until('processed', async () => (await row('tebex_queue', id)).processed);
  await new Promise((r) => setTimeout(r, 500));
  assert.ok(!read(config.inbox).includes('99999'));
});

test('marketplace purchase takes the real price and grants the item', async () => {
  const buy = async (user_id) => ok(await db.from('marketplace_transactions')
    .insert({ user_id, item_id: BORDER, pz_username: 'someone_else', price: 0, item_type: 'x' }).select('id').single()).id;
  const id = await buy(ALICE);
  const tx = await until('purchase', async () => { const t = await row('marketplace_transactions', id); return ['COMPLETED', 'FAILED'].includes(t.status) && t; });
  assert.deepEqual([tx.status, tx.error], ['COMPLETED', null]);
  assert.equal(read(path.join(config.vaultDir, 'test_alice.txt')), 'account_number=1\nprimary=500\n');
  assert.equal(ok(await db.from('user_inventory').select('*').match({ user_id: ALICE, item_id: BORDER })).length, 1);

  const poor = await buy(BOB); // no bank file
  const failed = await until('refusal', async () => { const t = await row('marketplace_transactions', poor); return t.status === 'FAILED' && t; });
  assert.match(failed.error, /Bank account not found/);
});

test('pass reward: checked in game, then delivered and claimed', async () => {
  const reward = (user_id, pz_username) => ({
    user_id, pz_username, pass_id: PASS, level_id: LEVEL, item_id: 'Base.Crisps', item_count: 2,
    tebex_command_type: 'ITEM', tebex_command_data: 'Base.Crisps,2',
  });
  const [a, b] = ok(await db.from('item_delivery_queue')
    .insert([reward(ALICE, 'test_alice'), reward(BOB, 'test_bob')]).select('id'));
  await until('delivered', async () => (await row('item_delivery_queue', a.id)).status === 'COMPLETED');
  await until('inbox line', () => read(config.inbox).includes('ITEM|test_alice|Base.Crisps,2\n'));
  const full = await until('refused', async () => { const r = await row('item_delivery_queue', b.id); return r.status === 'FAILED' && r; });
  assert.equal(full.error, 'INVENTORY_FULL');
  const claims = ok(await db.from('pineapple_pass_rewards_claimed').select('user_id').eq('level_id', LEVEL));
  assert.deepEqual(claims, [{ user_id: ALICE }]);
});

test('no answer from the game fails the delivery instead of hanging', async () => {
  gameAnswers = false;
  const { id } = ok(await db.from('item_delivery_queue')
    .insert({ pz_username: 'test_alice', item_id: 'Base.Axe' }).select('id').single());
  const r = await until('timeout', async () => { const x = await row('item_delivery_queue', id); return x.status === 'FAILED' && x; });
  assert.equal(r.error, 'BRIDGE_TIMEOUT');
  gameAnswers = true;
});

test('item lookup stores the item and its icon; a bad item does not block the next', async () => {
  const [bad, good] = ok(await db.from('item_processing_queue')
    .insert([{ item_id: 'Base.Nothing' }, { item_id: 'Base.Hammer' }]).select('id'));
  await until('lookup', async () => (await row('item_processing_queue', good.id)).status === 'COMPLETED', 40_000);
  assert.equal((await row('item_processing_queue', bad.id)).status, 'FAILED');
  const item = ok(await db.from('pz_items').select('*').eq('item_id', 'Base.Hammer').single());
  assert.equal(item.display_name, 'Hammer');
  const status = await new Promise((resolve, reject) => http.get(item.icon_url, (res) => { res.resume(); resolve(res.statusCode); }).on('error', reject));
  assert.equal(status, 200);
});

test('console commands', async () => {
  const commands = createCommands(bridge);
  commands['tebex-item']('test_bob', 'Base.Axe', '3');
  commands['tebex-money']('test_bob', '10');
  commands['tebex-role']('test_bob', 'VIP');
  commands['tebex-weapon']('test_bob', 'Base.Axe', 'Melee', 'rare', '2');
  for (const line of ['ITEM|test_bob|Base.Axe,3', 'MONEY|test_bob|10', 'ROLE|test_bob|VIP', 'WEAPON|test_bob|Base.Axe,Melee,rare,2']) {
    assert.ok(read(config.inbox).includes(`${line}\n`), line);
  }
  const file = path.join(config.statsDir, 'test_bob.json');
  fs.mkdirSync(config.statsDir, { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ username: 'test_bob', hours_survived: 20, kills: { zombies: 40 } }));
  await commands.force('test_bob');
  assert.equal(ok(await db.from('player_stats').select('data').eq('username', 'test_bob').single()).data.kills.zombies, 40);
  await commands.validate('test_alice', 'Base.Axe');
  await until('validate', async () => ok(await db.from('item_delivery_queue').select('id').match({ source: 'console', status: 'COMPLETED' })).length);
});
