"use server"

import { createClient } from "@/utils/supabase/server"
import { getRanksForUsers } from "./rank-actions"

export async function fetchLeaderboard(seasonId?: string | null, page: number = 1, limit: number = 9) {
    const supabase = await createClient()

    // If seasonId is 'all-time' or undefined/null, we pass NULL to the RPC to signal All Time mode
    // If seasonId is a valid UUID, we pass it directly.

    const rpcParam = seasonId === 'all-time' ? null : seasonId
    const offset = (page - 1) * limit

    // Fetch limit + 1 to check for next page
    const { data, error } = await supabase.rpc("get_leaderboard", {
        season_id_param: rpcParam,
        limit_count: limit + 1,
        offset_count: offset
    })

    if (error) {
        console.error("Error fetching leaderboard:", error)
        return { data: [], hasNextPage: false }
    }

    const hasNextPage = data && data.length > limit
    const slicedData = hasNextPage ? data.slice(0, limit) : data

    // Enrich with Ranks
    if (slicedData && slicedData.length > 0) {
        const usersToFetch = slicedData.map((u: any) => u.username)
        const ranksMap = await getRanksForUsers(usersToFetch)

        slicedData.forEach((u: any) => {
            u.tebex_rank = ranksMap.get(u.username)
        })
    }

    return { data: slicedData || [], hasNextPage }
}

export async function fetchActiveSeason() {
    const supabase = await createClient()

    // Check for scheduled activations
    await supabase.rpc("resolve_scheduled_seasons")

    const { data } = await supabase.from("seasons").select("*").eq("is_active", true).single()
    return data
}

export async function fetchAllSeasons() {
    const supabase = await createClient()

    // Check for scheduled activations
    await supabase.rpc("resolve_scheduled_seasons")

    const { data } = await supabase.from("seasons").select("*").order("end_at", { ascending: false })
    return data || []
}

export async function fetchTopFactions(seasonId?: string | null) {
    const supabase = await createClient()

    const rpcParam = seasonId === 'all-time' ? null : seasonId

    const { data, error } = await supabase.rpc("get_top_factions", {
        limit_count: 50,
        season_id_param: rpcParam
    })

    if (error) {
        console.error("Error fetching top factions:", error)
        return []
    }
    return data
}

export async function fetchTopEarners(seasonId?: string | null) {
    const supabase = await createClient()

    const rpcParam = seasonId === 'all-time' ? null : seasonId

    const { data, error } = await supabase.rpc("get_top_earners", {
        limit_count: 50,
        season_id_param: rpcParam
    })

    if (error) {
        console.error("Error fetching top earners:", error)
        return []
    }
    return data
}

export async function fetchGlobalStats() {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc("get_global_stats")

    if (error) {
        console.error("Error fetching global stats:", error)
        return null
    }
    return data && data.length > 0 ? data[0] : null
}

export async function fetchUserRank(username: string, seasonId?: string | null) {
    const supabase = await createClient()

    const rpcParam = seasonId === 'all-time' ? null : seasonId

    const { data, error } = await supabase.rpc("get_user_rank", {
        target_username: username,
        season_id_param: rpcParam
    })

    if (error) {
        console.error("Error fetching user rank:", error)
        return null
    }

    // RPC returns a table, but for a specific user it should be 1 row
    const user = data?.[0] || null

    if (user) {
        const ranksMap = await getRanksForUsers([user.username])
        user.tebex_rank = ranksMap.get(user.username)
    }

    return user
}

export async function fetchUserEarnerRank(username: string, seasonId?: string | null) {
    const supabase = await createClient()

    const rpcParam = seasonId === 'all-time' ? null : seasonId

    const { data, error } = await supabase.rpc("get_user_earner_rank", {
        target_username: username,
        season_id_param: rpcParam
    })

    if (error) {
        console.error("Error fetching user earner rank:", error.code, error.message, error.details || 'No details')
        return null
    }

    const user = data?.[0] || null

    if (user) {
        const ranksMap = await getRanksForUsers([user.username])
        user.tebex_rank = ranksMap.get(user.username)
    }

    return user
}

export async function fetchUserFactionRank(username: string, seasonId?: string | null) {
    const supabase = await createClient()

    const rpcParam = seasonId === 'all-time' ? null : seasonId

    const { data, error } = await supabase.rpc("get_user_faction_rank", {
        target_username: username,
        season_id_param: rpcParam
    })

    if (error) {
        console.error("Error fetching user faction rank:", error.code, error.message, error.details || 'No details')
        return null
    }

    return data?.[0] || null
}

export async function transitionSeasons() {
    const supabase = await createClient()
    await supabase.rpc("resolve_scheduled_seasons")
    const { data } = await supabase.from("seasons").select("id").eq("is_active", true).single()
    return data?.id || null
}

export async function fetchLeaderboardCount(seasonId?: string | null, category: string = 'overall') {
    const supabase = await createClient()
    const rpcParam = seasonId === 'all-time' ? null : seasonId

    // For Factions and Earners, the fetch calls above limit to 50.
    // So the count should also cap at 50 to match?
    // User wants "hasNextPage" to be accurate.
    // If the list is only 50 max, then count is min(50, true_count).
    // But `fetchTopFactions` returns ALL up to Limit (50).
    // If we use count(*) on player stats, it might say 1000, but fetch only returns 50.
    // So we must be consistent.

    // HOWEVER, for Overall, it is paginated DB side without hard limit (except reasonable bounds).

    try {
        if (category === 'overall') {
            // Count query for overall
            // Need to filter by date like the main query
            // Querying raw tables is faster.

            // 1. Get Season Start Date if needed
            let startDate = null
            if (rpcParam) {
                const { data: season } = await supabase.from('seasons').select('start_at').eq('id', rpcParam).single()
                if (season) startDate = season.start_at
            }

            let query = supabase.from('player_stats').select('*', { count: 'exact', head: true })

            // Apply Blacklist
            // Subquery blacklist?
            // "not.in" is tricky with subqueries in Supabase JS client directly for simple count without complex filters.
            // But we can approximate or use RPC.
            // Writing a generic `get_users_count` RPC is safer and reuses logic.

            // Let's implement a quick RPC for count: `get_leaderboard_count(season_id, category)`
            const { data, error } = await supabase.rpc('get_leaderboard_count', {
                season_id_param: rpcParam,
                category_param: category
            })

            return data || 0
        }

        // For Factions and Earners, the RPCs return top 50. 
        // Since it's limited to 50, we can just fetch the whole array length?
        // But fetchTopFactions is the heavy query we want to avoid blocking.

        // Let's assume for now we use the same `get_leaderboard_count` RPC approach for them too.
        const { data, error } = await supabase.rpc('get_leaderboard_count', {
            season_id_param: rpcParam,
            category_param: category
        })
        return data || 0

    } catch (e) {
        console.error("Count fetch failed", e)
        return 0
    }
}
