// Attacks and normal use of a production build (`next start`) against a real, local Supabase.
//
// Needs `npx supabase start`, then a build and a running site with the same variables. See
// .github/workflows/ci.yml for the exact steps.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { before, test } from 'node:test'
import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { signTebexBody } from '../lib/tebex-webhook.ts'

const env = process.env
const SITE = env.SITE_URL || 'http://127.0.0.1:3000'
const SUPABASE = env.NEXT_PUBLIC_SUPABASE_URL
if (!['127.0.0.1', 'localhost'].includes(new URL(SUPABASE).hostname)) {
    throw new Error('These tests change data, so they only run against a local Supabase.')
}

const ALICE = '22222222-2222-4222-8222-222222222222'
const NEWBIE = '44444444-4444-4444-8444-444444444444'
const PASS = 'bbbbbbbb-0000-4000-8000-000000000001'
const LEVEL_ITEM = 'cccccccc-0000-4000-8000-000000000001'
const LEVEL_MONEY = 'cccccccc-0000-4000-8000-000000000002'
const LEVEL_PREMIUM = 'cccccccc-0000-4000-8000-000000000003'
const BORDER = 'dddddddd-0000-4000-8000-000000000001'
const PASS_BORDER = 'dddddddd-0000-4000-8000-000000000002'

const db = createClient(SUPABASE, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data }
const cookies = {}

async function signIn(email) {
    const { properties } = ok(await db.auth.admin.generateLink({ type: 'magiclink', email }))
    const jar = new Map()
    const client = createServerClient(SUPABASE, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
        cookies: {
            getAll: () => [...jar].map(([name, value]) => ({ name, value })),
            setAll: list => list.forEach(({ name, value }) => jar.set(name, value))
        }
    })
    ok(await client.auth.verifyOtp({ token_hash: properties.hashed_token, type: 'email' }))
    return [...jar].map(([name, value]) => `${name}=${value}`).join('; ')
}

// Server Actions are plain HTTP endpoints. This finds their IDs in the build, the way anyone can
// find them in the page's JavaScript, and calls them without the user interface.
const manifest = JSON.parse(readFileSync(new URL('../.next/server/server-reference-manifest.json', import.meta.url)))
const actions = new Map(Object.entries(manifest.node).map(([id, { workers }]) => {
    const [page, { exportedName }] = Object.entries(workers)[0]
    const path = page.replace(/^app/, '').replace(/\/page$/, '').replace('[username]', 'test_alice').replace('[identifier]', 'farm') || '/'
    return [exportedName, { id, path }]
}))

async function call(cookie, name, args = [], headers = {}) {
    const action = actions.get(name)
    assert.ok(action, `no Server Action named ${name}`)
    let body = JSON.stringify(args)
    let type = { 'Content-Type': 'text/plain;charset=UTF-8' }
    if (args[0] instanceof FormData) {
        body = new FormData()
        for (const [key, value] of args[0]) body.append(`1_${key}`, value)
        body.append('0', '["$K1"]')
        type = {}
    }
    const response = await fetch(SITE + action.path, {
        method: 'POST', redirect: 'manual', body,
        headers: { ...type, Accept: 'text/x-component', 'Next-Action': action.id, Origin: SITE, Cookie: cookie ?? '', ...headers }
    })
    const text = await response.text()
    const row = text.match(/"a":"\$@(\w+)"/)?.[1]
    const value = row && text.split('\n').find(line => line.startsWith(`${row}:`))?.slice(row.length + 1)
    if (!value) return { status: response.status, missing: true }
    if (value.startsWith('E')) return { status: response.status, threw: true }
    return { status: response.status, value: value === '"$undefined"' ? undefined : JSON.parse(value) }
}

const form = fields => { const f = new FormData(); for (const [k, v] of Object.entries(fields)) f.append(k, v); return f }

function webhook(body, signature = signTebexBody(body, env.TEBEX_WEBHOOK_SECRET)) {
    return fetch(`${SITE}/api/tebex/webhook`, { method: 'POST', body, headers: { 'Content-Type': 'application/json', 'X-Signature': signature } })
}
const payment = (transactionId, amount) => JSON.stringify({
    id: crypto.randomUUID(), type: 'payment.completed',
    subject: {
        transaction_id: transactionId, price_paid: { amount, currency: 'USD' }, customer: { username: { username: 'test_alice' } },
        products: [{ id: 1001, name: 'Test Package', paid_price: { amount, currency: 'USD' } }]
    }
})

before(async () => {
    for (const name of ['admin', 'alice', 'bob', 'unlinked']) cookies[name] = await signIn(`${name}@example.test`)
})

test('pages load for a visitor, a player and an admin', async () => {
    const get = async (path, cookie = '') => {
        const response = await fetch(SITE + path, { redirect: 'manual', headers: { Cookie: cookie } })
        return { status: response.status, html: await response.text(), location: response.headers.get('location') }
    }
    for (const path of ['/', '/store', '/ping']) assert.equal((await get(path)).status, 200, path)
    assert.match((await get('/leaderboards')).location, /auth_error=not_logged_in/)
    for (const path of ['/', '/store', '/leaderboards', '/factions', '/marketplace', '/pineapple-pass', '/test_alice']) {
        const page = await get(path, cookies.alice)
        assert.equal(page.status, 200, path)
        assert.doesNotMatch(page.html, /__next_error__/, path)
    }
    assert.match((await get('/test_alice', cookies.bob)).html, /Alice Example/)
    assert.match((await get('/admin', cookies.bob)).html, /ACCESS DENIED/)
    for (const path of ['/admin', '/admin/users', '/admin/tebex', '/admin/marketplace', '/admin/system', '/admin/seasons/leaderboards', '/admin/seasons/pineapple-pass']) {
        const page = await get(path, cookies.admin)
        assert.equal(page.status, 200, path)
        assert.doesNotMatch(page.html, /ACCESS DENIED|__next_error__/, path)
    }
})

const ADMIN_ACTIONS = {
    createTheme: ['Hacked', 'x'], getAdminMarketplaceItems: [], archiveMarketplaceItem: [BORDER, true],
    upsertMarketplaceItem: [{ id: BORDER, name: 'Hacked', type: 'avatar_border', asset_url: '/x', price_pulps: 0 }],
    createBundle: [{ name: 'Hacked', price_pulps: 1, asset_url: '/x' }, BORDER, PASS_BORDER],
    updateBundle: [BORDER, { name: 'Hacked', price_pulps: 1 }, BORDER, PASS_BORDER],
    upsertCollection: [{ name: 'Hacked' }, []], getCollections: [], getBundleContents: [BORDER],
    updateLeaderboardWeights: [{ zombie_kills: 999 }], startNewSeason: ['Hacked', ''], endCurrentSeason: [],
    activateSeason: ['aaaaaaaa-0000-4000-8000-000000000001'], updateSeason: ['aaaaaaaa-0000-4000-8000-000000000001', { name: 'Hacked' }],
    deleteSeason: ['aaaaaaaa-0000-4000-8000-000000000001'], uploadSeasonLogo: [form({ file: 'x' })], getBlacklist: [], getSeasons: [],
    addToBlacklist: ['test_alice', 'Hacked'], removeFromBlacklist: [PASS], searchPlayers: ['test'],
    createPineapplePassDraft: [{ season_id: 'aaaaaaaa-0000-4000-8000-000000000001', levels: [], matrix: [] }],
    publishPineapplePass: [PASS, '2099-01-01'], deletePineapplePass: [PASS], fetchPineapplePassDetails: [PASS],
    fetchWeaponModifiers: [], trackItemForProcessingIfMissing: ['Base.Hacked'], searchPzItems: ['axe'], fetchWebsiteCosmetics: [],
    adminFetchWeeklyChallengeTemplates: [], adminCreateWeeklyChallengeTemplate: [{ title: 'Hacked', stat_requirement: 1, xp_reward: 9999 }],
    adminDeleteWeeklyChallengeTemplate: [PASS], adminUpdateWeeklyChallengeTemplate: [PASS, { xp_reward: 9999 }], adminFetchCurrentUserStats: [],
    saveSystemDialog: ['store_faq', { title: 'Hacked', content: '<script>1</script>' }],
    getWorkshopTracks: [], addWorkshopTracks: ['1'], deleteWorkshopTrack: [PASS],
    createTebexMapping: [form({ package_id: '1' })], deleteTebexMapping: [1], configureTebexPackage: [1, 'Hacked', '#fff', [{ type: 'ITEM', data: 'Base.Axe,99' }]],
    updatePackageColor: [1001, '#000'], updatePackagePrice: [1001, 99999], updatePackagePerks: [1001, []], getAllTebexPurchases: [1, ''],
    createMilestoneLevel: ['Hacked', 0, '', []], updateMilestoneLevel: [1, { threshold_amount: 0 }], deleteMilestoneLevel: [1],
    addMilestoneReward: [1, 'MONEY', '99999'], deleteMilestoneReward: [1], updateTebexStoreStatus: [false],
    createManualDonation: ['test_bob', 99999], updateMonthlyGoalTarget: [1]
}

test('every admin action refuses normal players and visitors', async () => {
    const snapshot = async () => JSON.stringify(await Promise.all([
        'marketplace_themes', 'marketplace_items', 'marketplace_collections', 'system_settings', 'system_dialogs', 'seasons', 'leaderboard_blacklist',
        'pineapple_passes', 'pineapple_pass_levels', 'pineapple_pass_weekly_challenges', 'item_processing_queue', 'workshop_tracks',
        'tebex_package_mappings', 'tebex_milestone_levels', 'tebex_milestone_rewards', 'tebex_purchases'
    ].map(async table => ok(await db.from(table).select('*').order(table === 'system_settings' || table === 'system_dialogs' ? 'key' : 'id')))))
    const start = await snapshot()
    for (const [name, args] of Object.entries(ADMIN_ACTIONS)) {
        const result = await call(cookies.bob, name, args)
        assert.ok(result.threw, `${name} answered a normal player: ${JSON.stringify(result)}`)
        const guest = await call('', name, args)
        assert.ok(guest.threw || guest.missing, `${name} answered a visitor: ${JSON.stringify(guest)}`)
    }
    assert.equal(await snapshot(), start, 'an admin action changed data for a normal player')
})

test('admin actions still work for an admin', async () => {
    const run = async (name, args) => {
        const result = await call(cookies.admin, name, args)
        assert.ok(!result.threw && !result.missing, `${name}: ${JSON.stringify(result)}`)
        assert.ok(!result.value?.error, `${name}: ${result.value?.error}`)
        return result.value
    }
    await run('createTheme', ['Winter', 'Snowflake'])
    await run('updateLeaderboardWeights', [{ zombie_kills: 5, bandit_kills: 10, survival_hours: 1, economy: 0.5 }])
    await run('saveSystemDialog', ['store_faq', { title: 'FAQ', content: '<p>Hi</p>' }])
    await run('upsertCollection', [{ name: 'Starter', is_visible: true }, [BORDER]])
    await run('trackItemForProcessingIfMissing', ['Base.Hammer'])
    assert.equal(ok(await db.from('item_processing_queue').select('id').eq('item_id', 'Base.Hammer')).length, 1)
    assert.equal((await run('trackItemForProcessingIfMissing', ['Base.Axe'])).message, 'Item exists')
    await run('updateTebexStoreStatus', [true])
    await run('createManualDonation', ['test_admin', 25, 'Cash'])
    assert.equal((await run('adminFetchWeeklyChallengeTemplates')).data.length, 3)
    assert.ok((await run('getSeasons')).active)
})

test('webhook: forged, valid and repeated payments', async () => {
    const purchases = async () => ok(await db.from('tebex_purchases').select('*').eq('username', 'test_alice'))
    const queued = async () => ok(await db.from('tebex_queue').select('*').eq('username', 'test_alice'))
    const body = payment('tbx-e2e-1', 600)

    assert.equal((await webhook(body, 'f'.repeat(64))).status, 401)
    assert.equal((await webhook(body, '')).status, 401)
    assert.equal((await webhook(body.replace('600', '9000'), signTebexBody(body, env.TEBEX_WEBHOOK_SECRET))).status, 401)
    assert.equal((await purchases()).length, 0)

    // Before the payment this player is not a donor
    assert.match((await call(cookies.alice, 'purchaseItem', [BORDER])).value.error, /limited to Donors/)
    assert.match((await call(cookies.alice, 'claimPineapplePassReward', [LEVEL_PREMIUM])).value.error, /Premium/)

    assert.equal((await webhook(body)).status, 200)
    assert.deepEqual((await purchases()).map(p => Number(p.price_paid)), [600])
    assert.deepEqual((await queued()).map(q => q.command_type).sort(), ['ITEM', 'ROLE'])

    assert.equal((await webhook(body)).status, 200)
    await Promise.all([1, 2, 3].map(() => webhook(payment('tbx-e2e-2', 10))))
    assert.equal((await purchases()).length, 2)
    assert.equal((await queued()).length, 3)

    const check = await webhook(JSON.stringify({ id: 'v1', type: 'validation.webhook' }))
    assert.deepEqual(await check.json(), { id: 'v1' })
})

test('account linking', async () => {
    ok(await db.from('pending_links').insert({ username: 'test_new', link_code: 'AB12CD' }))
    const link = code => call(cookies.unlinked, 'linkAccount', [form({ code })])
    assert.match((await link('ZZZZZZ')).value.error, /Invalid or expired/)
    assert.deepEqual((await link('AB12CD')).value, { success: true, username: 'test_new' })
    assert.equal(ok(await db.from('profiles').select('pz_username').eq('id', NEWBIE).single()).pz_username, 'test_new')
    assert.equal(ok(await db.from('pending_links').select('username')).length, 0)
})

test('marketplace purchase creates one request with the real price', async () => {
    assert.match((await call(cookies.bob, 'purchaseItem', [BORDER])).value.error, /limited to Donors/)
    assert.match((await call(cookies.alice, 'purchaseItem', [PASS_BORDER])).value.error, /no longer available/)
    const results = await Promise.all([1, 2].map(() => call(cookies.alice, 'purchaseItem', [BORDER])))
    assert.deepEqual(results.map(r => r.value.error.split('.')[0]).sort(), ['This purchase is already being processed', 'Transaction timed out'])
    const rows = ok(await db.from('marketplace_transactions').select('*').eq('user_id', ALICE))
    assert.deepEqual(rows.map(r => [r.status, r.price]), [['PENDING', 500]])
})

test('pass rewards are granted once and only to their owner', async () => {
    const before = ok(await db.from('tebex_queue').select('id').eq('command_type', 'MONEY')).length
    const claims = await Promise.all([1, 2, 3].map(() => call(cookies.alice, 'claimPineapplePassReward', [LEVEL_MONEY])))
    assert.equal(claims.filter(c => c.value.success).length, 1)
    assert.equal(ok(await db.from('tebex_queue').select('id').eq('command_type', 'MONEY')).length, before + 1)

    assert.match((await call(cookies.bob, 'claimPineapplePassReward', [LEVEL_MONEY])).value.error, /Not enough XP/)
    assert.match((await call(cookies.bob, 'claimPineapplePassReward', [LEVEL_PREMIUM])).value.error, /Premium/)

    const item = (await call(cookies.alice, 'claimPineapplePassReward', [LEVEL_ITEM])).value
    assert.equal(item.success, true)
    assert.match((await call(cookies.alice, 'claimPineapplePassReward', [LEVEL_ITEM])).value.error, /pending delivery/)
    assert.equal((await call(cookies.alice, 'claimPineapplePassReward', [LEVEL_PREMIUM])).value.success, true)

    const queueId = item.queueId
    assert.equal((await call(cookies.bob, 'pollItemDeliveryQueue', [queueId])).value.success, false)
    assert.equal((await call(cookies.alice, 'pollItemDeliveryQueue', [queueId])).value.status, 'PENDING')

    assert.equal((await call(cookies.alice, 'forceItemDeliveryClaim', [queueId])).value.success, false, 'not failed yet')
    ok(await db.from('item_delivery_queue').update({ status: 'FAILED', error: 'INVENTORY_FULL' }).eq('id', queueId))
    assert.equal((await call(cookies.bob, 'forceItemDeliveryClaim', [queueId])).value.success, false, 'someone else')
    const forced = await Promise.all([1, 2, 3].map(() => call(cookies.alice, 'forceItemDeliveryClaim', [queueId])))
    assert.equal(forced.filter(f => f.value.success).length, 1)
})

test('ping votes store no IP address and ignore made-up ones', async () => {
    const node = env.NEXT_PUBLIC_SERVER_NODES.split('|')[1]
    const vote = (args, ip) => call('', 'logPingPreference', args, { 'X-Real-IP': ip })
    assert.equal((await vote([node, 'Test ISP', 'Test City', '198.51.100.99'], '198.51.100.7')).value.success, true)
    assert.equal((await vote([node, 'Test ISP', 'Test City', '198.51.100.98'], '198.51.100.7')).value.success, true)
    assert.equal((await vote(['evil.test', 'Test ISP', 'Test City'], '198.51.100.8')).value.success, false)
    const rows = ok(await db.from('ping_preferences').select('*'))
    assert.equal(rows.length, 1)
    assert.doesNotMatch(JSON.stringify(rows), /198\.51\.100/)
})

test('dev login does not exist in a production build', async () => {
    assert.equal((await fetch(`${SITE}/dev-login`, { headers: { Cookie: cookies.bob } })).status, 404)
    assert.match((await fetch(`${SITE}/dev-login`, { redirect: 'manual' })).headers.get('location'), /auth_error/)
    const result = await call(cookies.bob, 'signInDev', [form({ email: 'admin@example.test' })])
    assert.ok(result.threw, JSON.stringify(result))
})

test('checkout needs a linked account', async () => {
    const checkout = cookie => fetch(`${SITE}/api/tebex/checkout`, { method: 'POST', redirect: 'manual', headers: { Cookie: cookie }, body: '{"packageId":1001}' })
    assert.ok((await checkout('')).status >= 300)
    assert.equal((await checkout(cookies.bob)).status, 503, 'no Tebex token in this build')
})
