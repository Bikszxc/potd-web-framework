"use server"

import { createClient } from "@/utils/supabase/server"
import { requireAdmin } from "@/lib/admin"
import { revalidatePath } from "next/cache"

// --- SETTINGS ---

export async function updateLeaderboardWeights(weights: any) {
    const { supabase } = await requireAdmin()

    const { error } = await supabase.rpc("upsert_system_setting", {
        setting_key: "leaderboard_weights",
        setting_value: weights
    })

    if (error) {
        console.error("Error updating weights:", error)
        return { error: error.message }
    }

    revalidatePath("/admin/seasons/leaderboards")
    revalidatePath("/leaderboards")
    return { success: true }
}

export async function getLeaderboardWeights() {
    const supabase = await createClient()
    const { data } = await supabase
        .from("system_settings")
        .select("value")
        .eq("key", "leaderboard_weights")
        .single()

    return data?.value || {
        zombie_kills: 5,
        bandit_kills: 10,
        survival_hours: 1,
        economy: 0.5
    }
}

// --- SEASONS ---

export async function startNewSeason(name: string, logoUrl: string, startAt?: string, endAt?: string, rewards?: any) {
    const { supabase } = await requireAdmin()

    const { data, error } = await supabase.rpc("start_season", {
        season_name: name,
        season_logo: logoUrl || null,
        start_date: startAt || new Date().toISOString(),
        end_date: endAt || null,
        season_rewards: rewards || {}
    })

    if (error) {
        return { error: error.message }
    }

    revalidatePath("/admin/seasons/leaderboards")
    revalidatePath("/leaderboards")
    return { success: true, seasonId: data }
}

export async function activateSeason(id: string) {
    const { supabase } = await requireAdmin()

    const { error } = await supabase.rpc("activate_season", {
        target_season_id: id
    })

    if (error) return { error: error.message }

    revalidatePath("/admin/seasons/leaderboards")
    revalidatePath("/leaderboards")
    return { success: true }
}



export async function endCurrentSeason() {
    const { supabase } = await requireAdmin()

    const { error } = await supabase.rpc("end_season", {
        force_end: true
    })

    if (error) {
        return { error: error.message }
    }

    revalidatePath("/admin/seasons/leaderboards")
    revalidatePath("/leaderboards")
    return { success: true }
}

export async function getSeasons() {
    const { supabase } = await requireAdmin()

    // Check for scheduled activations
    await supabase.rpc("resolve_scheduled_seasons")

    const { data: active } = await supabase
        .from("seasons")
        .select("*")
        .eq("is_active", true)
        .single()

    // Fetch all inactive
    const { data: inactive } = await supabase
        .from("seasons")
        .select("*")
        .eq("is_active", false)
        .order("start_at", { ascending: false })

    const now = new Date()
    const upcoming = inactive?.filter(s => new Date(s.start_at) > now) || []
    const history = inactive?.filter(s => new Date(s.start_at) <= now) || []

    return {
        active,
        upcoming: upcoming || [],
        history: history || []
    }
}

export async function updateSeason(id: string, data: { name?: string; logo_url?: string; start_at?: string; end_at?: string; rewards?: any }) {
    const { supabase } = await requireAdmin()

    const { error } = await supabase
        .from("seasons")
        .update(data)
        .eq("id", id)

    if (error) return { error: error.message }

    revalidatePath("/admin/seasons/leaderboards")
    return { success: true }
}

export async function deleteSeason(id: string) {
    const { supabase } = await requireAdmin()

    const { error } = await supabase
        .from("seasons")
        .delete()
        .eq("id", id)

    if (error) return { error: error.message }

    revalidatePath("/admin/seasons/leaderboards")
    return { success: true }
}

export async function uploadSeasonLogo(formData: FormData) {
    const { supabase } = await requireAdmin()
    const file = formData.get("file") as File

    if (!file) {
        return { error: "No file provided" }
    }

    // validate file type
    if (!file.type.startsWith("image/")) {
        return { error: "Invalid file type. Only images are allowed." }
    }

    // validate file size (e.g. 2MB)
    if (file.size > 2 * 1024 * 1024) {
        return { error: "File size too large. Max 2MB." }
    }

    const fileExt = file.name.split(".").pop()
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`
    const filePath = `${fileName}`

    const { error: uploadError } = await supabase.storage
        .from("season_logos")
        .upload(filePath, file)

    if (uploadError) {
        return { error: uploadError.message }
    }

    const { data: { publicUrl } } = supabase.storage
        .from("season_logos")
        .getPublicUrl(filePath)

    return { success: true, url: publicUrl }
}

// --- BLACKLIST ---

export async function getBlacklist() {
    const { supabase } = await requireAdmin()
    const { data } = await supabase
        .from("leaderboard_blacklist")
        .select("*")
        .order("created_at", { ascending: false })

    return data || []
}

export async function addToBlacklist(username: string, reason: string) {
    const { supabase } = await requireAdmin()

    // Resolve username to ensure it exists (optional, or rely on client search)
    // We strictly use the username string from the form

    const { error } = await supabase
        .from("leaderboard_blacklist")
        .insert({
            username,
            reason
        })

    if (error) {
        return { error: error.message }
    }

    revalidatePath("/admin/seasons/leaderboards")
    return { success: true }
}

export async function removeFromBlacklist(id: string) {
    const { supabase } = await requireAdmin()

    const { error } = await supabase
        .from("leaderboard_blacklist")
        .delete()
        .eq("id", id)

    if (error) {
        return { error: error.message }
    }

    revalidatePath("/admin/seasons/leaderboards")
    return { success: true }
}

export async function searchPlayers(query: string) {
    const { supabase } = await requireAdmin()

    const { data, error } = await supabase.rpc("search_players", {
        search_query: query
    })

    if (error) {
        console.error(error)
        return []
    }

    return data || []
}
