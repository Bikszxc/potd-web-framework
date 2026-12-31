'use server'

import { createClient } from "@/utils/supabase/server"
import { getRankForUser } from "./rank-actions"
import { quoteFilterValue } from "@/lib/postgrest"

export async function getMiniProfile(identifier: string) {
    if (!identifier) return { success: false }

    const supabase = await createClient()

    // Identifier logic:
    // If starts with '@', it's a web username (profiles.username)
    // Otherwise, likely a pz_username (profiles.pz_username OR player_stats.username)

    let isWebUsername = identifier.startsWith('@')
    let cleanIdentifier = identifier.startsWith('@') ? identifier.slice(1) : identifier

    // 1. Try to fetch Profile (web data)
    // We search by username OR pz_username
    let query = supabase
        .from('profiles')
        .select(`
            id,
            username,
            pz_username,
            bio,
            avatar_url,
            equipped_border:marketplace_items!equipped_border_id(asset_url, metadata),
            equipped_banner:marketplace_items!equipped_banner_id(asset_url, metadata)
        `)

    if (isWebUsername) {
        query = query.eq('username', cleanIdentifier)
    } else {
        // Could be pz_username or username? Assume pz_username first for "routingId" usage
        const value = quoteFilterValue(cleanIdentifier)
        query = query.or(`pz_username.eq.${value},username.eq.${value}`)
    }

    const { data: profile } = await query.single()

    // 2. Identify PZ Username for Stats Lookup
    let pzUsername = profile?.pz_username

    if (!pzUsername && !isWebUsername) {
        // If we didn't find a profile but identifier looks like a pz_username, try using it directly
        pzUsername = cleanIdentifier
    }

    let gameStats = null

    // 3. Fetch Player Stats (gameplay data)
    if (pzUsername) {
        const { data: statsData } = await supabase
            .from('player_stats')
            .select('data')
            .eq('username', pzUsername)
            .single()

        if (statsData) {
            gameStats = statsData.data
        }
    }

    // 4. Construct Result
    // If we have neither profile nor stats, basic failure (or just return empty stats)
    if (!profile && !gameStats) {
        return { success: false }
    }

    // Merge data
    const mergedStats = {
        // Bio comes from web profile
        bio: profile?.bio,
        id: profile?.id,

        // Character Name: Prefer game character name, fall back to pz_username or web username
        characterName: gameStats?.character?.name || profile?.pz_username || profile?.username || cleanIdentifier,

        // Rank: From Tebex/Donator Rank (Standardized)
        rank: await getRankForUser(profile?.pz_username) || gameStats?.rank,

        // Faction: From game stats
        faction: gameStats?.faction?.tag,

        // Kills: From game stats
        kills: gameStats?.kills || { zombies: 0, bandits: 0, survivors: 0 },

        // Additional stats for hover card
        activity: gameStats?.activity || {},
        hours_survived: gameStats?.hours_survived || 0,
        economy: gameStats?.economy || { total: 0 },

        // Extra profile assets (if needed by caller, though usually caller has some)
        avatarUrl: profile?.avatar_url,
        banner: Array.isArray(profile?.equipped_banner) ? profile?.equipped_banner[0] : profile?.equipped_banner,
        border: Array.isArray(profile?.equipped_border) ? profile?.equipped_border[0] : profile?.equipped_border,
    }

    return { success: true, stats: mergedStats }
}
