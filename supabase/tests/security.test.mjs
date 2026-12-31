// Each test plays an attacker or a normal user through the same roles the public API uses.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import pg from 'pg';

const ADMIN = '11111111-1111-4111-8111-111111111111';
const ALICE = '22222222-2222-4222-8222-222222222222';
const BOB = '33333333-3333-4333-8333-333333333333';
const NEWBIE = '44444444-4444-4444-8444-444444444444';
const PASS = 'bbbbbbbb-0000-4000-8000-000000000001';
const LEVEL_ITEM = 'cccccccc-0000-4000-8000-000000000001';
const BORDER = 'dddddddd-0000-4000-8000-000000000001';
const PASS_BORDER = 'dddddddd-0000-4000-8000-000000000002';

const connectionString = process.env.DATABASE_URL;
let db;
before(async () => { db = new pg.Client({ connectionString }); await db.connect(); });
after(() => db.end());

// Runs fn as one API role, then rolls everything back.
async function as(client, role, uid, fn) {
  const claims = JSON.stringify({ sub: uid ?? '', role });
  await client.query(`select set_config('request.jwt.claims', $1, true), set_config('request.jwt.claim.sub', $2, true),
    set_config('request.jwt.claim.role', $3, true)`, [claims, uid ?? '', role]);
  await client.query(`set local role ${role}`);
  try { return await fn((sql, args) => client.query(sql, args)); }
  finally { await client.query('reset role').catch(() => {}); }
}
async function rollback(fn) {
  await db.query('begin');
  try { return await fn((sql, args) => db.query(sql, args)); } finally { await db.query('rollback'); }
}
const user = (uid, fn) => as(db, 'authenticated', uid, fn);
const service = (fn) => as(db, 'service_role', null, fn);
// Runs a statement that must fail, keeping the transaction usable.
async function fails(q, sql, args, pattern) {
  await db.query('savepoint s');
  await assert.rejects(q(sql, args), pattern);
  await db.query('rollback to savepoint s');
}

test('admin functions reject normal users and accept admins', () => rollback(async () => {
  const calls = [
    `select public.upsert_system_setting('leaderboard_weights', '{"zombie_kills": 999}')`,
    `select public.end_season()`,
    `select public.start_season('Mine')`,
    `select public.activate_season('aaaaaaaa-0000-4000-8000-000000000001')`,
    `select public.rotate_weekly_challenges()`,
  ];
  await user(BOB, async (q) => { for (const sql of calls) await fails(q, sql, [], /Admin access required/); });
  await user(ADMIN, async (q) => { for (const sql of calls) await q(sql); });
}));

test('anonymous visitors cannot call admin, service or private functions', () => rollback(async () => {
  await as(db, 'anon', null, async (q) => {
    await fails(q, `select public.end_season()`, [], /permission denied/);
    await fails(q, `select public.claim_link_code('${BOB}', 'X')`, [], /permission denied/);
    await fails(q, `select private.create_system_post('x', 'y')`, [], /permission denied/);
    await fails(q, `select * from private.app_config`, [], /permission denied/);
  });
}));

test('signed-in users cannot call service-only functions', () => rollback(async () => {
  await user(BOB, async (q) => {
    await fails(q, `select public.claim_link_code('${BOB}', 'X')`, [], /permission denied/);
    await fails(q, `select public.complete_item_delivery(gen_random_uuid())`, [], /permission denied/);
    await fails(q, `select public.record_tebex_payment('t', 'test_bob', '[]', 'USD', 'USD')`, [], /permission denied/);
    await fails(q, `select public.increment_item_purchase_count('${BORDER}')`, [], /permission denied/);
    await fails(q, `select private.end_season(true)`, [], /permission denied/);
  });
}));

test('a blank admin role setting means nobody is an admin', () => rollback(async (q) => {
  await q(`update private.app_config set value = '' where key = 'admin_discord_role_id'`);
  await q(`update public.profiles set discord_roles = '[""]' where id = $1`, [ADMIN]);
  await user(ADMIN, async (u) => assert.equal((await u('select public.is_admin() as a')).rows[0].a, false));
}));

test('normal users cannot write admin-managed tables', () => rollback(async () => {
  await user(BOB, async (q) => {
    await fails(q, `insert into public.announcements (title, content) values ('x', 'y')`, [], /row-level security/);
    await fails(q, `insert into public.workshop_tracks (mod_id, channel_id) values ('1', '2')`, [], /row-level security/);
    assert.equal((await q(`update public.marketplace_items set price_pulps = 0`)).rowCount, 0);
    assert.equal((await q(`delete from public.pineapple_pass_weekly_challenges`)).rowCount, 0);
    assert.equal((await q(`update public.system_settings set value = '{}'`)).rowCount, 0);
  });
  await user(ADMIN, async (q) => {
    await q(`insert into public.announcements (title, content) values ('x', 'y')`);
    assert.ok((await q(`update public.marketplace_items set price_pulps = 1`)).rowCount > 0);
  });
}));

test('profile owners can edit cosmetics but not trusted columns', () => rollback(async () => {
  await user(BOB, async (q) => {
    const bad = [`pulps = 999999`, `pz_username = 'test_alice2'`, `is_linked = false`, `username = 'Rich Donor'`,
      `discord_roles = '["local-admin-role"]'`, `equipped_border_id = '${BORDER}'`];
    for (const set of bad) await fails(q, `update public.profiles set ${set} where id = $1`, [BOB], /cannot change this profile field/);
    assert.equal((await q(`update public.profiles set bio = 'hi', pronouns = 'they', socials = '{}', avatar_url = 'a', cover_url = 'b' where id = $1`, [BOB])).rowCount, 1);
    assert.equal((await q(`update public.profiles set bio = 'hacked' where id = $1`, [ALICE])).rowCount, 0);
    await fails(q, `insert into public.profiles (id, pulps) values (gen_random_uuid(), 1)`, [], /row-level security/);
  });
}));

test('equip_item still works through the profile guard, for owned items only', () => rollback(async (admin) => {
  await user(BOB, async (q) => assert.equal((await q(`select public.equip_item($1) r`, [BORDER])).rows[0].r.success, false));
  await admin(`insert into public.user_inventory (user_id, item_id) values ($1, $2)`, [BOB, BORDER]);
  await user(BOB, async (q) => {
    assert.equal((await q(`select public.equip_item($1) r`, [BORDER])).rows[0].r.success, true);
    assert.equal((await q(`select equipped_border_id e from public.profiles where id = $1`, [BOB])).rows[0].e, BORDER);
  });
}));

test('link codes: unreadable, single use, expiring', () => rollback(async (admin) => {
  await admin(`insert into public.pending_links (username, link_code) values ('new_player', 'ABC123')`);
  await admin(`insert into public.pending_links (username, link_code, created_at) values ('old_player', 'OLD123', now() - interval '16 minutes')`);
  await user(BOB, async (q) => assert.equal((await q(`select * from public.pending_links`)).rowCount, 0));
  const claim = (code) => service(async (q) => (await q(`select public.claim_link_code($1, $2) r`, [NEWBIE, code])).rows[0].r);
  assert.equal((await claim('OLD123')).error, 'INVALID_CODE');
  assert.deepEqual(await claim('ABC123'), { success: true, username: 'new_player' });
  assert.equal((await claim('ABC123')).error, 'INVALID_CODE');
  const p = (await admin(`select pz_username, is_linked from public.profiles where id = $1`, [NEWBIE])).rows[0];
  assert.deepEqual(p, { pz_username: 'new_player', is_linked: true });
}));

test('link codes: guessing is rate limited, and a taken character stays taken', () => rollback(async (admin) => {
  await admin(`insert into public.pending_links (username, link_code) values ('test_alice', 'TAKEN1')`);
  const claim = (uid, code) => service(async (q) => (await q(`select public.claim_link_code($1, $2) r`, [uid, code])).rows[0].r);
  assert.equal((await claim(NEWBIE, 'TAKEN1')).error, 'ALREADY_LINKED');
  for (let i = 0; i < 10; i++) assert.equal((await claim(BOB, `BAD${i}`)).error, 'INVALID_CODE');
  assert.equal((await claim(BOB, 'BAD')).error, 'RATE_LIMITED');
}));

test('marketplace: users cannot insert transactions, and prices come from the item', () => rollback(async (admin) => {
  const sql = `insert into public.marketplace_transactions (user_id, pz_username, item_id, price, item_type)
    values ($1, 'test_alice', $2, 0, 'bundle') returning *`;
  await user(BOB, (q) => fails(q, sql, [BOB, BORDER], /row-level security/));
  await service(async (q) => {
    const row = (await q(sql, [BOB, BORDER])).rows[0];
    assert.deepEqual([row.price, row.item_type, row.pz_username, row.status], [500, 'avatar_border', 'test_bob', 'PENDING']);
    await fails(q, sql, [BOB, BORDER], /one_pending_purchase_idx/);
    await fails(q, sql, [BOB, PASS_BORDER], /not for sale/);
    await fails(q, sql, [NEWBIE, BORDER], /linked character/);
  });
  await admin(`select public.increment_item_purchase_count($1)`, [BORDER]);
  assert.equal((await admin(`select purchase_count c from public.marketplace_items where id = $1`, [BORDER])).rows[0].c, 1);
}));

const insertDelivery = `insert into public.item_delivery_queue
  (user_id, pass_id, level_id, pz_username, item_id, item_count, status, error, tebex_command_type, tebex_command_data)
  values ($1, '${PASS}', '${LEVEL_ITEM}', $2, 'Base.Crisps', 2, $3, $4, 'ITEM', 'Base.Crisps,2') returning id`;

test('forcing a delivery: owner only, INVENTORY_FULL only, once only', () => rollback(async (admin) => {
  const full = (await admin(insertDelivery, [ALICE, 'test_alice', 'FAILED', 'INVENTORY_FULL'])).rows[0].id;
  const full2 = (await admin(insertDelivery, [ALICE, 'test_alice', 'FAILED', 'INVENTORY_FULL'])).rows[0].id;
  const offline = (await admin(insertDelivery, [ALICE, 'test_alice', 'FAILED', 'PLAYER_OFFLINE'])).rows[0].id;
  const queued = async () => Number((await admin(`select count(*) n from public.tebex_queue where username = 'test_alice'`)).rows[0].n);
  await user(BOB, (q) => fails(q, `select public.force_item_delivery($1)`, [full], /not found/));
  await as(db, 'anon', null, (q) => fails(q, `select public.force_item_delivery($1)`, [full], /permission denied/));
  await user(ALICE, async (q) => {
    await fails(q, `select public.force_item_delivery($1)`, [offline], /cannot be forced/);
    assert.equal((await q(`select public.force_item_delivery($1) r`, [full])).rows[0].r, true);
    await fails(q, `select public.force_item_delivery($1)`, [full], /cannot be forced/);
    // A second failed row for the same reward delivers nothing.
    assert.equal((await q(`select public.force_item_delivery($1) r`, [full2])).rows[0].r, false);
  });
  assert.equal(await queued(), 1);
  await fails(admin, insertDelivery, [ALICE, 'test_alice', 'PENDING', null], /already claimed/);
}));

test('two forced deliveries at the same moment deliver once', async () => {
  const id = (await db.query(insertDelivery, [ALICE, 'test_alice', 'FAILED', 'INVENTORY_FULL'])).rows[0].id;
  const clients = [new pg.Client({ connectionString }), new pg.Client({ connectionString })];
  try {
    for (const c of clients) await c.connect();
    const results = await Promise.allSettled(clients.map(async (c) => {
      await c.query('begin');
      try {
        const r = await as(c, 'authenticated', ALICE, async (q) => {
          const res = await q(`select public.force_item_delivery($1) r`, [id]);
          await q('select pg_sleep(0.3)'); // hold the lock so the calls really overlap
          return res.rows[0].r;
        });
        await c.query('commit');
        return r;
      } catch (e) { await c.query('rollback'); throw e; }
    }));
    assert.equal(results.filter((r) => r.status === 'fulfilled' && r.value === true).length, 1);
    const n = (await db.query(`select count(*)::int n from public.tebex_queue where username = 'test_alice'`)).rows[0].n;
    assert.equal(n, 1);
  } finally {
    for (const c of clients) await c.end();
    await db.query(`delete from public.tebex_queue where username = 'test_alice'`);
    await db.query(`delete from public.item_delivery_queue where user_id = $1`, [ALICE]);
    await db.query(`delete from public.pineapple_pass_rewards_claimed where user_id = $1`, [ALICE]);
  }
});

test('one open delivery per reward, completed by the bridge', () => rollback(async (admin) => {
  const id = (await admin(insertDelivery, [ALICE, 'test_alice', 'PENDING', null])).rows[0].id;
  await fails(admin, insertDelivery, [ALICE, 'test_alice', 'PENDING', null], /one_open_delivery_per_level_idx/);
  await service(async (q) => {
    assert.equal((await q(`select public.complete_item_delivery($1) r`, [id])).rows[0].r, true);
    assert.equal((await q(`select public.complete_item_delivery($1) r`, [id])).rows[0].r, false);
  });
  const row = (await admin(`select command_type, command_data from public.tebex_queue where username = 'test_alice'`)).rows;
  assert.deepEqual(row, [{ command_type: 'ITEM', command_data: 'Base.Crisps,2' }]);
}));

test('weekly challenge XP is granted once', () => rollback(async (admin) => {
  const ch = (await admin(`select ac.id from public.pineapple_pass_active_challenges ac
    join public.pineapple_pass_weekly_challenges wc on wc.id = ac.challenge_id where wc.stat_path_notation = 'kills.zombies'`)).rows[0].id;
  const xp = async () => (await admin(`select total_xp from public.pineapple_pass_user_progress where user_id = $1`, [ALICE])).rows[0].total_xp;
  const start = await xp();
  assert.equal(start, 60, 'seed sync gives 1 XP per zombie');
  await user(BOB, async (q) => assert.match((await q(`select public.claim_weekly_challenge($1) r`, [ch])).rows[0].r.error, /not finished/));
  await user(ALICE, async (q) => {
    assert.equal((await q(`select public.claim_weekly_challenge($1) r`, [ch])).rows[0].r.success, true);
    assert.match((await q(`select public.claim_weekly_challenge($1) r`, [ch])).rows[0].r.error, /already claimed/);
    assert.equal((await q(`update public.pineapple_pass_user_progress set total_xp = 99999`)).rowCount, 0);
  });
  assert.equal(await xp(), start + 100);
}));

test('Tebex payments are recorded once, with one milestone reward', () => rollback(async (admin) => {
  const pay = (tx) => service(async (q) => (await q(`select public.record_tebex_payment($1, 'test_bob', $2, 'EUR', 'USD') r`,
    [tx, JSON.stringify([{ id: 1001, name: 'Test Package', price: 400 }, { id: 9999, name: 'Unmapped', price: 200 }])])).rows[0].r);
  assert.equal(await pay('tbx-1'), true);
  assert.equal(await pay('tbx-1'), false);
  const bought = (await admin(`select price_paid::int p, currency c from public.tebex_purchases order by id`)).rows;
  assert.deepEqual(bought, [{ p: 400, c: 'EUR' }, { p: 200, c: 'EUR' }]);
  const queue = async () => (await admin(`select command_type t, command_data d from public.tebex_queue order by id`)).rows;
  assert.deepEqual(await queue(), [{ t: 'ITEM', d: 'Base.Axe,1' }, { t: 'ROLE', d: 'Supporter' }]);
  assert.equal(await pay('tbx-2'), true);
  assert.equal((await queue()).filter((r) => r.t === 'ROLE').length, 1);
}));

test('only admins can add a donation by hand', () => rollback(async () => {
  const sql = `insert into public.tebex_purchases (package_id, package_name, username, transaction_id, price_paid, currency)
    values (0, 'Manual', 'test_bob', 'MANUAL-1', 5000, 'USD')`;
  await user(BOB, (q) => fails(q, sql, [], /row-level security/));
  await user(ADMIN, (q) => q(sql));
}));

test('storage: users only write their own folder, admins write site images', () => rollback(async () => {
  const put = `insert into storage.objects (bucket_id, name) values ($1, $2)`;
  await user(BOB, async (q) => {
    await q(put, ['avatars', `${BOB}/a.webp`]);
    await fails(q, put, ['avatars', `${ALICE}/a.webp`], /row-level security/);
    for (const b of ['decorations', 'system', 'milestones', 'season_logos', 'item-icons']) await fails(q, put, [b, 'x.webp'], /row-level security/);
    const faction = (await q(`select id from public.factions where name = 'Test Farmers'`)).rows[0].id;
    await fails(q, put, ['factions', `${faction}/x.webp`], /row-level security/);
  });
  await user(ALICE, async (q) => {
    const faction = (await q(`select id from public.factions where name = 'Test Farmers'`)).rows[0].id;
    await q(put, ['factions', `${faction}/x.webp`]);
    assert.equal((await q(`update storage.objects set name = 'x' where name = $1`, [`${BOB}/a.webp`])).rowCount, 0);
  });
  await user(ADMIN, (q) => q(put, ['decorations', 'border.webp']));
}));

test('visitor network data is not readable', () => rollback(async (admin) => {
  await admin(`insert into public.ping_preferences values ('hash', 'Main', 'isp', 'city')`);
  await user(BOB, async (q) => assert.equal((await q(`select * from public.ping_preferences`)).rowCount, 0));
}));

test('faction moderators cannot take over a faction', () => rollback(async (admin) => {
  await admin(`update public.factions set moderator_ids = array['${BOB}']::uuid[], owner_id = null where name = 'Test Farmers'`);
  await user(BOB, async (q) => {
    await fails(q, `update public.factions set owner_id = $1 where name = 'Test Farmers'`, [BOB], /Moderators can only/);
    assert.equal((await q(`update public.factions set image_url = 'x' where name = 'Test Farmers'`)).rowCount, 1);
  });
}));

test('a stats sync updates the graveyard, season, faction and feed', () => rollback(async (admin) => {
  const lb = (await admin(`select username, points::int p from public.get_leaderboard('aaaaaaaa-0000-4000-8000-000000000001')`)).rows;
  assert.deepEqual(lb, [{ username: 'test_alice', p: 320 }, { username: 'test_bob', p: 132 }]);
  assert.ok((await admin(`select 1 from public.posts where type = 'leaderboard_rank_change'`)).rowCount > 0);
  assert.equal((await admin(`select owner_id from public.factions where name = 'Test Farmers'`)).rows[0].owner_id, ALICE);
  await admin(`update public.player_stats set data = '{"hours_survived": 0, "kills": {"zombies": 0}}' where username = 'test_alice'`);
  assert.equal((await admin(`select zombie_kills z from public.graveyard`)).rows[0].z, 80);
  assert.equal((await admin(`select 1 from public.posts where type = 'death_log' and author_id = $1`, [ALICE])).rowCount, 1);
}));

test('every table has row level security', async () => {
  const r = await db.query(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`);
  assert.deepEqual(r.rows, []);
});
