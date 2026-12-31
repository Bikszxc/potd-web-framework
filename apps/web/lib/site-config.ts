/**
 * Everything that differs from one server to another, read from NEXT_PUBLIC_* variables.
 *
 * Next.js replaces `process.env.NEXT_PUBLIC_X` with its value at build time, and only when it is
 * written out in full, so do not loop over names here. Rebuild the site after you change a value.
 *
 * Every value in this file ends up in the browser. Never add a secret.
 */

export interface ServerNode {
    label: string
    /** IP address or host name that players type into the game. */
    ip: string
    /** Optional HTTPS address that answers quickly, used to measure ping from the browser. */
    pingUrl: string | null
    isProxy: boolean
    proxyNum: number | null
}

/**
 * Parses `Label|host|pingUrl,Label|host|pingUrl`. The ping URL is optional.
 * The first entry is the game server. Any others are shown as proxies.
 */
export function parseServerNodes(value: string | undefined): ServerNode[] {
    return (value ?? '')
        .split(',')
        .map(entry => entry.split('|').map(part => part.trim()))
        .filter(([label, ip]) => label && ip)
        .map(([label, ip, pingUrl], index) => ({
            label,
            ip,
            pingUrl: pingUrl || null,
            isProxy: index > 0,
            proxyNum: index > 0 ? index : null,
        }))
}

function toNumber(value: string | undefined, fallback: number): number {
    const parsed = Number(value)
    return value && Number.isFinite(parsed) ? parsed : fallback
}

const nodes = parseServerNodes(process.env.NEXT_PUBLIC_SERVER_NODES)

export const siteConfig = {
    name: process.env.NEXT_PUBLIC_SITE_NAME || 'My Zomboid Server',
    tagline: process.env.NEXT_PUBLIC_SITE_TAGLINE || 'A Project Zomboid Server',
    logo: process.env.NEXT_PUBLIC_SITE_LOGO || '/potdlogo.webp',
    url: (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/+$/, ''),
    /** Empty hides every Discord button. */
    discordUrl: process.env.NEXT_PUBLIC_DISCORD_INVITE_URL || '',

    nodes,
    /** The game server itself, or null when none is configured. */
    mainNode: nodes[0] ?? null,
    gamePort: toNumber(process.env.NEXT_PUBLIC_SERVER_PORT, 16261),

    /** ISO 4217 code of the currency that store prices and milestones are set in. */
    currency: process.env.NEXT_PUBLIC_STORE_CURRENCY || 'USD',
    /** A player whose milestone threshold is at least this much counts as a donor. */
    donorThreshold: toNumber(process.env.NEXT_PUBLIC_DONOR_THRESHOLD, 500),
}

/** The symbol of the store currency, for example "$". */
export const currencySymbol = new Intl.NumberFormat('en-US', { style: 'currency', currency: siteConfig.currency })
    .formatToParts(0)
    .find(part => part.type === 'currency')?.value ?? siteConfig.currency

/** Formats an amount in the store currency without decimals, for example "$1,000". */
export function formatMoney(amount: number): string {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: siteConfig.currency,
        maximumFractionDigits: 0,
    }).format(amount)
}
