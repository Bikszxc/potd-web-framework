'use server'

import { createClient } from "@/utils/supabase/server"
import { escapeLike, quoteFilterValue } from "@/lib/postgrest"
import { getMilestoneLevels } from "./tebex-actions"

export interface Rank {
    name: string
    rank_color: string
    image_url: string
    threshold_amount: number
}

/**
 * Ranks come from what an in-game account has spent in the store.
 *
 * Only pass the linked in-game name (`profiles.pz_username`). It is proven with a link code. The
 * website name comes from Discord, where anyone can call themselves after a donor.
 */
export async function getRankForUser(pzUsername?: string | null): Promise<Rank | undefined> {
    if (!pzUsername) return undefined
    return (await getRanksForUsers([pzUsername])).get(pzUsername)
}

/** Looks up several accounts at once. The result can be read by name in any letter case. */
export async function getRanksForUsers(pzUsernames: (string | null | undefined)[]): Promise<Map<string, Rank>> {
    const names = Array.from(new Set(pzUsernames.filter((name): name is string => !!name)))
    const ranks = new Map<string, Rank>()
    if (names.length === 0) return ranks

    const supabase = await createClient()
    const { data: purchases } = await supabase
        .from('tebex_purchases')
        .select('username, price_paid')
        .or(names.map(name => `username.ilike.${quoteFilterValue(escapeLike(name))}`).join(','))

    // Player names are not case sensitive in the store
    const spend = new Map<string, number>()
    purchases?.forEach(purchase => {
        const key = purchase.username?.toLowerCase()
        if (key) spend.set(key, (spend.get(key) || 0) + Number(purchase.price_paid || 0))
    })

    const levels = [...(await getMilestoneLevels())].sort((a: any, b: any) => b.threshold_amount - a.threshold_amount)

    for (const name of names) {
        const total = spend.get(name.toLowerCase()) || 0
        const level = total > 0 ? levels.find((l: any) => total >= l.threshold_amount) : undefined
        if (!level) continue

        const rank: Rank = {
            name: level.name,
            rank_color: level.rank_color,
            image_url: level.image_url,
            threshold_amount: level.threshold_amount
        }
        ranks.set(name, rank)
        ranks.set(name.toLowerCase(), rank)
    }

    return ranks
}
