// The quick start from the README: `npm run dev` with the made-up players, then /dev-login.
import assert from 'node:assert/strict'
import { test } from 'node:test'

const SITE = process.env.SITE_URL || 'http://localhost:3000'

test('dev login signs in as a seeded player', async () => {
    const page = await (await fetch(`${SITE}/dev-login`)).text()
    const action = page.match(/name="(\$ACTION_ID_\w+)"/)?.[1]
    assert.ok(action, 'the form is missing')

    const form = new FormData()
    form.append(action, '')
    form.append('email', 'alice@example.test')
    const response = await fetch(`${SITE}/dev-login`, { method: 'POST', body: form, redirect: 'manual', headers: { Origin: SITE } })
    assert.equal(response.status, 303)
    const cookie = response.headers.getSetCookie().map(value => value.split(';')[0]).join('; ')
    assert.match(cookie, /auth-token/)

    const feed = await (await fetch(SITE, { headers: { Cookie: cookie } })).text()
    assert.match(feed, /First harvest of the season/)
})
