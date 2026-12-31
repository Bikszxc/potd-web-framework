import { createAdminClient } from '@/utils/supabase/admin'
import { NextResponse } from 'next/server'
import { siteConfig } from '@/lib/site-config'
import { isValidTebexSignature, parseTebexPayment } from '@/lib/tebex-webhook'

// Lets you check in a browser that the address is right.
export async function GET() {
    return NextResponse.json({
        status: 'active',
        message: 'Tebex Webhook Endpoint is Ready',
        configured: !!process.env.TEBEX_WEBHOOK_SECRET
    })
}

export async function POST(request: Request) {
    const secret = process.env.TEBEX_WEBHOOK_SECRET
    if (!secret) {
        console.error('TEBEX_WEBHOOK_SECRET is not set')
        return NextResponse.json({ error: 'Server configuration error' }, { status: 500 })
    }

    try {
        const rawBody = await request.text()

        if (!isValidTebexSignature(rawBody, request.headers.get('x-signature'), secret)) {
            console.warn('[TEBEX] Rejected a webhook with an invalid signature')
            return NextResponse.json({ error: 'Invalid signature' }, { status: 401 })
        }

        const body = JSON.parse(rawBody)

        if (body.type === 'validation.webhook') {
            return NextResponse.json({ id: body.id })
        }

        if (body.type !== 'payment.completed') {
            return NextResponse.json({ status: 'ignored' })
        }

        const payment = parseTebexPayment(body)
        if (!payment) {
            console.error(`[TEBEX] Webhook ${body.id} has no user name, transaction or products`)
            return NextResponse.json({ error: 'Unsupported payment payload' }, { status: 422 })
        }

        // One database transaction records the purchase and queues its rewards. Tebex sends the same
        // webhook again when it gets no answer, so a payment that is already recorded does nothing.
        const { data: recorded, error } = await createAdminClient().rpc('record_tebex_payment', {
            p_transaction_id: payment.transactionId,
            p_username: payment.username,
            p_products: payment.products,
            p_currency: payment.currency,
            p_store_currency: siteConfig.currency
        })
        if (error) throw error

        if (!recorded) console.log(`[TEBEX] Payment ${payment.transactionId} was already recorded`)
        return NextResponse.json({ id: body.id })

    } catch (error) {
        console.error('[TEBEX FATAL ERROR]', error)
        return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 })
    }
}
