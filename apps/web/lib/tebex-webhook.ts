import crypto from 'crypto'

/** Tebex signs the SHA-256 of the raw body with the webhook secret. */
export function signTebexBody(rawBody: string, secret: string): string {
    const bodyHash = crypto.createHash('sha256').update(rawBody).digest('hex')
    return crypto.createHmac('sha256', secret).update(bodyHash).digest('hex')
}

export function isValidTebexSignature(rawBody: string, signature: string | null, secret: string): boolean {
    if (!signature) return false
    const expected = Buffer.from(signTebexBody(rawBody, secret))
    const received = Buffer.from(signature)
    return expected.length === received.length && crypto.timingSafeEqual(expected, received)
}

export interface TebexPayment {
    transactionId: string
    username: string
    currency: string
    products: { id: number; name: string; price: number }[]
}

/** Reads the parts of a payment.completed webhook that the store needs. Null when any is missing. */
export function parseTebexPayment(body: any): TebexPayment | null {
    const subject = body?.subject
    const products = Array.isArray(subject?.products) ? subject.products : []
    const customer = subject?.customer?.username
    // The checkout route stores the in-game name in `custom`. The others cover the shapes Tebex
    // uses for stores where the buyer types a user name.
    const username = customer?.username || (typeof customer === 'string' ? customer : null) || subject?.custom?.username
    const transactionId = subject?.transaction_id || body?.id

    if (typeof username !== 'string' || !username || !transactionId || products.length === 0) return null

    const paidTotal = Number(subject.price_paid?.amount ?? subject.price?.amount ?? 0)
    return {
        transactionId: String(transactionId),
        username,
        currency: subject.price_paid?.currency || subject.price?.currency || 'USD',
        products: products.map((product: any) => ({
            id: Number(product.id),
            name: String(product.name ?? ''),
            // The payment total is only the price of a product when it is the only one.
            price: Number(product.paid_price?.amount ?? (products.length === 1 ? paidTotal : product.base_price?.amount) ?? 0),
        })),
    }
}
