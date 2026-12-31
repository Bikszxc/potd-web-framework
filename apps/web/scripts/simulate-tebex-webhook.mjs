// Sends a signed, made-up Tebex payment to the local website, to test the store without paying.
//
//   node --env-file=.env.local scripts/simulate-tebex-webhook.mjs <in-game name> <package id> [amount]
//
// Send it again with the same transaction ID (fourth argument) to check that nothing is granted twice.
import crypto from 'node:crypto'

const [username, packageId, amount = '10', transactionId = `test-${Date.now()}`] = process.argv.slice(2)
const secret = process.env.TEBEX_WEBHOOK_SECRET
if (!username || !packageId || !secret) {
    console.error('Usage: node --env-file=.env.local scripts/simulate-tebex-webhook.mjs <in-game name> <package id> [amount] [transaction id]')
    console.error('TEBEX_WEBHOOK_SECRET must be set. Any value works locally.')
    process.exit(1)
}

const currency = process.env.NEXT_PUBLIC_STORE_CURRENCY || 'USD'
const body = JSON.stringify({
    id: crypto.randomUUID(),
    type: 'payment.completed',
    date: new Date().toISOString(),
    subject: {
        transaction_id: transactionId,
        price_paid: { amount: Number(amount), currency },
        customer: { username: { id: '1', username } },
        products: [{ id: Number(packageId), name: 'Test Package', quantity: 1, paid_price: { amount: Number(amount), currency } }]
    }
})
const bodyHash = crypto.createHash('sha256').update(body).digest('hex')
const signature = crypto.createHmac('sha256', secret).update(bodyHash).digest('hex')

const response = await fetch('http://localhost:3000/api/tebex/webhook', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Signature': signature },
    body
})
console.log(`Transaction ${transactionId}: ${response.status} ${await response.text()}`)
