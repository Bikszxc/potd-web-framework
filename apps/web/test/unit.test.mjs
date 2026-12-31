import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isDevLoginEnabled } from '../lib/dev-login.ts'
import { escapeLike, quoteFilterValue } from '../lib/postgrest.ts'
import { safeRedirectPath } from '../lib/safe-redirect.ts'
import { parseServerNodes } from '../lib/site-config.ts'
import { isValidTebexSignature, parseTebexPayment, signTebexBody } from '../lib/tebex-webhook.ts'
import { isAdmin } from '../lib/access-control.ts'

test('sign-in only redirects to this site', () => {
    for (const next of ['//evil.test', '/\\evil.test', 'https://evil.test', '@evil.test', '.evil.test', '/\t/evil.test', '', null]) {
        assert.equal(safeRedirectPath(next), '/', String(next))
        assert.equal(new URL('https://site.test' + safeRedirectPath(next)).host, 'site.test')
    }
    assert.equal(safeRedirectPath('/store?tab=1'), '/store?tab=1')
})

test('dev login needs development mode and the opt-in', () => {
    const run = (NODE_ENV, ENABLE_DEV_LOGIN) => { Object.assign(process.env, { NODE_ENV, ENABLE_DEV_LOGIN }); return isDevLoginEnabled() }
    assert.equal(run('production', 'true'), false)
    assert.equal(run('development', ''), false)
    assert.equal(run('development', 'true'), true)
})

test('Tebex signatures', () => {
    const body = '{"id":"1"}'
    const good = signTebexBody(body, 'secret')
    assert.equal(isValidTebexSignature(body, good, 'secret'), true)
    assert.equal(isValidTebexSignature(body, good, 'other'), false)
    assert.equal(isValidTebexSignature(body + ' ', good, 'secret'), false)
    assert.equal(isValidTebexSignature(body, null, 'secret'), false)
    assert.equal(isValidTebexSignature(body, 'short', 'secret'), false)
})

test('Tebex payments keep the price of each product', () => {
    const payment = parseTebexPayment({
        id: 'webhook-1',
        subject: {
            transaction_id: 'tbx-1',
            price_paid: { amount: 30, currency: 'EUR' },
            customer: { username: { id: '1', username: 'Rick' } },
            products: [{ id: 1, name: 'A', paid_price: { amount: 10 } }, { id: '2', name: 'B', paid_price: { amount: 20 } }]
        }
    })
    assert.deepEqual(payment, {
        transactionId: 'tbx-1', username: 'Rick', currency: 'EUR',
        products: [{ id: 1, name: 'A', price: 10 }, { id: 2, name: 'B', price: 20 }]
    })
    const single = { id: 'w', subject: { price_paid: { amount: '5' }, custom: { username: 'Rick' }, products: [{ id: 1, name: 'A' }] } }
    assert.equal(parseTebexPayment(single).products[0].price, 5)
    assert.equal(parseTebexPayment({ id: 'w', subject: { products: [{ id: 1 }] } }), null)
})

test('user input cannot add database filters', () => {
    assert.equal(escapeLike('a_b%c\\'), 'a\\_b\\%c\\\\')
    assert.equal(quoteFilterValue('x",id.neq.0'), '"x\\",id.neq.0"')
})

test('server nodes', () => {
    assert.deepEqual(parseServerNodes(undefined), [])
    const nodes = parseServerNodes('Main|203.0.113.10, Asia|203.0.113.20|https://ping.example.com ')
    assert.equal(nodes.length, 2)
    assert.deepEqual([nodes[0].isProxy, nodes[0].pingUrl, nodes[1].isProxy, nodes[1].pingUrl], [false, null, true, 'https://ping.example.com'])
})

test('no admin role configured means no admins', () => {
    assert.equal(isAdmin({ discord_roles: ['1'] }, null), false)
    assert.equal(isAdmin({ discord_roles: [''] }, ''), false)
    assert.equal(isAdmin({ discord_roles: ['1'] }, '1'), true)
})
