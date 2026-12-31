"use server";

import { createClient } from "@/utils/supabase/server";
import { requireAdmin } from "@/lib/admin";
import { createAdminClient } from "@/utils/supabase/admin";
import { revalidatePath } from "next/cache";
import { escapeLike, quoteFilterValue } from "@/lib/postgrest";
import { siteConfig } from "@/lib/site-config";

// TYPES ------------------------------------------------------------------------------------------

export type PassTrackType = "FREE" | "PREMIUM";
export type RewardCategory = "IN_GAME" | "WEBSITE";
export type RewardType = "ITEM" | "WEAPON" | "MONEY" | "ROLE" | "PROFILE_BANNER" | "AVATAR_BORDER";

export interface PineapplePassLevelInput {
    level: number;
    track_type: PassTrackType;
    xp_required: number;
    reward_category: RewardCategory;
    reward_type: RewardType;
    reward_data: any;
}

export interface PineapplePassMatrixInput {
    stat_path_notation: string;
    xp_per_unit: number;
}

export interface PineapplePassInput {
    pass_id?: string;
    season_id: string;
    levels: PineapplePassLevelInput[];
    matrix: PineapplePassMatrixInput[];
}

// ADMIN ACTIONS ----------------------------------------------------------------------------------

/**
 * Creates a new Pineapple Pass in 'draft' status.
 */
export async function createPineapplePassDraft(input: PineapplePassInput) {
    const { supabase } = await requireAdmin();

    try {
        let passId = input.pass_id;

        if (passId) {
            // Update existing Draft / Publish
            await supabase.from("pineapple_passes").update({ season_id: input.season_id }).eq("id", passId);
            // DO NOT wholesale delete pineapple_pass_levels here! We will UPSERT later to preserve UUIDs for player claims.
            await supabase.from("pineapple_pass_xp_matrix").delete().eq("pass_id", passId);
        } else {
            // 1. Create the Pass header
            const { data: pass, error: passError } = await supabase
                .from("pineapple_passes")
                .insert({
                    season_id: input.season_id,
                    status: "draft"
                })
                .select()
                .single();

            if (passError) throw passError;
            passId = pass.id;
        }

        // 2. Insert or Update Levels (UPSERT)
        if (input.levels.length > 0) {
            const levelsToInsert = input.levels.map(l => {
                let pzItemId = null;
                if (l.reward_type === 'ITEM' || l.reward_type === 'WEAPON') {
                    pzItemId = l.reward_data?.item_id || null;
                }

                let wmDetailId = null;
                if (l.reward_type === 'WEAPON') {
                    wmDetailId = l.reward_data?.wmDetailId || null;
                }

                return {
                    pass_id: passId,
                    pz_item_id: pzItemId,
                    wm_detail_id: wmDetailId,
                    ...l
                };
            });

            // UPSERT matching on the unique constraint (pass_id, level, track_type)
            const { error: levelsError } = await supabase
                .from("pineapple_pass_levels")
                .upsert(levelsToInsert, { onConflict: "pass_id, level, track_type" });

            if (levelsError) throw levelsError;

            // Prune any levels that were removed (e.g. if admin reduced the total number of levels)
            const maxLevelNum = Math.max(...input.levels.map(l => l.level));
            await supabase
                .from("pineapple_pass_levels")
                .delete()
                .eq("pass_id", passId)
                .gt("level", maxLevelNum);
        }

        // 3. Insert Matrix
        if (input.matrix.length > 0) {
            const matrixToInsert = input.matrix.map(m => ({
                pass_id: passId,
                stat_path_notation: m.stat_path_notation,
                // Simple conversion to jsonpath. E.g. kills.zombies -> $.kills.zombies
                stat_jsonpath: `$.${m.stat_path_notation}`,
                xp_per_unit: m.xp_per_unit
            }));
            const { error: matrixError } = await supabase
                .from("pineapple_pass_xp_matrix")
                .insert(matrixToInsert);
            if (matrixError) throw matrixError;
        }

        revalidatePath("/admin/seasons/pineapple-pass");
        return { success: true, pass_id: passId };
    } catch (e: any) {
        return { success: false, error: e.message };
    }
}

/**
 * Publishes a drafted pass. Unpublishes any currently published pass.
 */
export async function publishPineapplePass(passId: string, endAt: string) {
    const { supabase } = await requireAdmin();

    try {
        // Unpublish current active
        await supabase
            .from("pineapple_passes")
            .update({ status: "draft" })
            .eq("status", "published");

        // Publish new target
        const { error } = await supabase
            .from("pineapple_passes")
            .update({ status: "published", end_at: endAt })
            .eq("id", passId);

        if (error) throw error;

        // Force a weekly challenges rotation to align with the pass launch
        await supabase.rpc('rotate_weekly_challenges');

        revalidatePath("/admin/seasons/pineapple-pass");
        revalidatePath("/pineapple-pass");
        return { success: true };
    } catch (e: any) {
        return { success: false, error: e.message };
    }
}

export async function fetchPineapplePassDetails(passId: string) {
    const { supabase } = await requireAdmin();
    const { data: pass, error } = await supabase
        .from("pineapple_passes")
        .select(`
            *,
            levels:pineapple_pass_levels (
                *,
                wm_detail_id,
                pz_item:pz_items ( display_name, icon_url, extra_data )
            ),
            matrix:pineapple_pass_xp_matrix (*)
        `)
        .eq("id", passId)
        .single();

    if (error) {
        console.error("Error fetching pass details:", error);
        return null;
    }
    return pass;
}

/**
 * Deletes a pass (should probably only allow if draft to preserve history, but cascading deletes)
 */
export async function deletePineapplePass(passId: string) {
    const { supabase } = await requireAdmin();
    try {
        const { error } = await supabase
            .from("pineapple_passes")
            .delete()
            .eq("id", passId);

        if (error) throw error;
        revalidatePath("/admin/seasons/pineapple-pass");
        return { success: true };
    } catch (e: any) {
        return { success: false, error: e.message };
    }
}

/**
 * Fetches WEAPON Modifiers from `wm_details` for admin dropdowns
 */
export async function fetchWeaponModifiers() {
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase
        .from("wm_details")
        .select("*")
        .order("weapon_type", { ascending: true })
        .order("mod_index", { ascending: true });

    if (error) {
        console.error("Error fetching wm_details:", error);
        return [];
    }
    return data;
}

/**
 * Ensures an item is tracked in item_processing_queue if missing from pz_items
 */
export async function trackItemForProcessingIfMissing(itemId: string) {
    await requireAdmin();
    const supabase = createAdminClient();

    // Check if it already exists in pz_items
    const { data: existingItem } = await supabase
        .from("pz_items")
        .select("item_id")
        .eq("item_id", itemId)
        .single();

    if (existingItem) return { success: true, message: "Item exists" };

    // It's missing, queue it
    const { data: existingQueue } = await supabase
        .from("item_processing_queue")
        .select("id")
        .eq("item_id", itemId)
        .eq("status", "PENDING")
        .single();

    if (existingQueue) return { success: true, message: "Already queued" };

    const { error } = await supabase
        .from("item_processing_queue")
        .insert({ item_id: itemId, status: "PENDING" });

    if (error) return { success: false, error: error.message };
    return { success: true, message: "Queued" };
}

/**
 * Searches pz_items table for autocomplete Combobox (Max 50 results)
 */
export async function searchPzItems(query: string, requireWeapon?: boolean) {
    const { supabase } = await requireAdmin();

    let queryBuilder = supabase
        .from("pz_items")
        .select("item_id, display_name, weight, icon_url, item_type")
        .limit(50);

    if (requireWeapon === true) {
        queryBuilder = queryBuilder.eq('item_type', 'Weapon');
    } else if (requireWeapon === false) {
        queryBuilder = queryBuilder.neq('item_type', 'Weapon');
    }

    if (query && query.trim() !== '') {
        const pattern = quoteFilterValue(`%${escapeLike(query)}%`);
        queryBuilder = queryBuilder.or(`display_name.ilike.${pattern},item_id.ilike.${pattern}`);
    }

    const { data, error } = await queryBuilder;
    if (error) {
        console.error("searchPzItems error:", error);
        return [];
    }
    return data;
}

/**
 * Fetch Website Cosmetics (Banners / Borders) from marketplace_items
 */
export async function fetchWebsiteCosmetics() {
    const { supabase } = await requireAdmin();

    const { data, error } = await supabase
        .from("marketplace_items")
        .select("id, name, type, asset_url")
        .in("type", ["avatar_border", "profile_banner"])
        .order("name", { ascending: true });

    if (error) {
        console.error("fetchWebsiteCosmetics error:", error);
        return [];
    }
    return data;
}

// PUBLIC/USER ACTIONS ----------------------------------------------------------------------------

export async function fetchActivePineapplePass() {
    const supabase = await createClient();

    const { data: pass, error } = await supabase
        .from("pineapple_passes")
        .select(`
            id, status, end_at,
            seasons ( id, name, start_at, is_active ),
            levels:pineapple_pass_levels (
                *,
                pz_item:pz_items ( display_name, icon_url, extra_data )
            )
        `)
        .eq("status", "published")
        .single();

    if (error && error.code !== 'PGRST116') {
        console.error("fetchActivePineapplePass error:", error);
        return null; // Don't throw if it's just missing
    }

    return pass;
}

/** Postgres error code for a unique index violation. */
const UNIQUE_VIOLATION = "23505";

export async function claimPineapplePassReward(levelId: string) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return { success: false, error: "Unauthorized" };

    const adminClient = createAdminClient();

    try {
        // 1. Get the level details
        const { data: level, error: levelErr } = await supabase
            .from("pineapple_pass_levels")
            .select("*, pass:pineapple_passes(status)")
            .eq("id", levelId)
            .single();

        if (levelErr) throw levelErr;

        // 2. Check if already claimed
        const { data: existingClaim } = await supabase
            .from("pineapple_pass_rewards_claimed")
            .select("id")
            .eq("user_id", user.id)
            .eq("level_id", levelId)
            .maybeSingle();

        if (existingClaim) throw new Error("Reward already claimed.");

        // 3. Check XP and the premium track
        const { data: profile } = await supabase
            .from("profiles")
            .select("pz_username")
            .eq("id", user.id)
            .single();

        const { data: progress } = await supabase
            .from("pineapple_pass_user_progress")
            .select("total_xp, has_premium")
            .eq("user_id", user.id)
            .eq("pass_id", level.pass_id)
            .maybeSingle();

        // Rewards of an ended pass stay claimable, but only for players who took part in it.
        // This also covers drafts that were never published.
        const pass = Array.isArray(level.pass) ? level.pass[0] : level.pass;
        if (pass?.status !== "published" && !progress) throw new Error("Pass is not currently active.");

        const totalXp = progress?.total_xp || 0;
        let hasPremium = progress?.has_premium || false;

        // Donors have the premium track even before the bridge has saved any progress for them.
        if (!hasPremium && profile?.pz_username) {
            const { getRankForUser } = await import("@/app/actions/rank-actions");
            const rankData = await getRankForUser(profile.pz_username);
            hasPremium = (rankData?.threshold_amount ?? 0) >= siteConfig.donorThreshold;
        }

        if (totalXp < level.xp_required) throw new Error("Not enough XP to claim this reward.");
        if (level.track_type === 'PREMIUM' && !hasPremium) throw new Error("Premium track required.");

        const rewardData = level.reward_data;

        // 4. Distribute Reward
        if (level.reward_category === "IN_GAME") {
            if (!profile?.pz_username) throw new Error("You must link a PZ character before claiming in-game items.");
            const pzUsername = profile.pz_username;

            if (level.reward_type === 'ITEM' || level.reward_type === 'WEAPON') {
                // PATH 1: ITEM / WEAPON (via the item_delivery_queue and the bridge)
                const isWeapon = level.reward_type === 'WEAPON';
                const itemId = (isWeapon && rewardData.pz_item_id) || rewardData.item_id || level.reward_type;
                const count = rewardData.count || rewardData.amount || 1;

                const { data: qData, error: qErr } = await adminClient
                    .from("item_delivery_queue")
                    .insert({
                        user_id: user.id,
                        pass_id: level.pass_id,
                        level_id: level.id,
                        pz_username: pzUsername,
                        item_id: itemId,
                        item_count: count,
                        tebex_command_type: level.reward_type,
                        tebex_command_data: isWeapon
                            ? `${itemId},${rewardData.weaponType},${rewardData.rarity},${rewardData.modIndex}`
                            : `${itemId},${count}`,
                        status: 'PENDING'
                    })
                    .select("id")
                    .single();

                // A unique index allows one open delivery per player and level.
                if (qErr?.code === UNIQUE_VIOLATION) {
                    throw new Error("You already have a pending delivery for this item. Please wait for it to process in-game.");
                }
                if (qErr) throw qErr;

                // The bridge marks the reward as claimed once the item is on its way.
                return { success: true, path: 1, queueId: qData.id as string };
            }

            if (level.reward_type === 'MONEY' || level.reward_type === 'ROLE') {
                // PATH 2: MONEY / ROLE (directly to tebex_queue)
                await claimThenDeliver(adminClient, user.id, level, () => adminClient
                    .from("tebex_queue")
                    .insert({
                        username: pzUsername,
                        command_type: level.reward_type,
                        command_data: `${level.reward_type === 'MONEY' ? rewardData.amount : rewardData.roleName}`
                    }));

                revalidatePath("/pineapple-pass");
                return { success: true, path: 2 };
            }

        } else if (level.reward_category === "WEBSITE") {
            // PATH 3: WEBSITE COSMETICS (directly to user_inventory)
            await claimThenDeliver(adminClient, user.id, level, () => adminClient
                .from("user_inventory")
                .insert({ user_id: user.id, item_id: rewardData.item_id }));

            revalidatePath("/pineapple-pass");
            return { success: true, path: 3 };
        }

        return { success: false, error: "Unknown reward type or category" };

    } catch (e: any) {
        return { success: false, error: e.message };
    }
}

/**
 * Records the claim before handing out the reward. The unique index on (user_id, level_id) lets
 * only one of several simultaneous requests through, so a reward cannot be claimed twice.
 */
async function claimThenDeliver(
    adminClient: ReturnType<typeof createAdminClient>,
    userId: string,
    level: { id: string; pass_id: string },
    deliver: () => PromiseLike<{ error: { message: string; code?: string } | null }>
) {
    const { data: claim, error: claimErr } = await adminClient
        .from("pineapple_pass_rewards_claimed")
        .insert({ user_id: userId, pass_id: level.pass_id, level_id: level.id })
        .select("id")
        .single();

    if (claimErr?.code === UNIQUE_VIOLATION) throw new Error("Reward already claimed.");
    if (claimErr) throw claimErr;

    const { error } = await deliver();
    if (error) {
        await adminClient.from("pineapple_pass_rewards_claimed").delete().eq("id", claim.id);
        throw new Error(error.message);
    }
}

/**
 * Polls the status of an item_delivery_queue record. Row level security only returns the
 * caller's own deliveries.
 */
export async function pollItemDeliveryQueue(queueId: string) {
    const supabase = await createClient();

    const { data, error } = await supabase
        .from("item_delivery_queue")
        .select("status, error")
        .eq("id", queueId)
        .single();

    if (error) return { success: false, error: error.message };
    return { success: true, status: data.status, errorReason: data.error };
}

/**
 * Called when a delivery failed with INVENTORY_FULL and the player clicks 'Proceed Anyway'. The
 * database function only accepts the caller's own delivery, in that state, and only once.
 */
export async function forceItemDeliveryClaim(queueId: string) {
    const supabase = await createClient();

    const { data: forced, error } = await supabase.rpc("force_item_delivery", { p_queue_id: queueId });

    if (error) return { success: false, error: error.message };
    if (!forced) return { success: false, error: "This delivery cannot be forced." };

    revalidatePath("/pineapple-pass");
    return { success: true };
}

// ------------------------------------------------------------------------------------------------
// WEEKLY CHALLENGES ACTIONS
// ------------------------------------------------------------------------------------------------

/**
 * Fetches the currently active weekly challenges and the logged-in user's progress.
 */
export async function fetchActiveWeeklyChallenges() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    // 1. Fetch active challenges that fit the current time window
    const { data: activeChallenges, error: activeErr } = await supabase
        .from("pineapple_pass_active_challenges")
        .select(`
            id,
            week_start_at,
            week_end_at,
            challenge:pineapple_pass_weekly_challenges(
                id,
                title,
                description,
                stat_path_notation,
                stat_requirement,
                xp_reward
            )
        `)
        .lte("week_start_at", new Date().toISOString())
        .gte("week_end_at", new Date().toISOString());

    if (activeErr) {
        console.error("fetchActiveWeeklyChallenges error:", activeErr);
        return { success: false, data: [] };
    }

    if (!activeChallenges || activeChallenges.length === 0) {
        return { success: true, data: [] };
    }

    // 2. Map progressed states
    let progressData: any[] = [];
    if (user) {
        const activeIds = activeChallenges.map(ac => ac.id);
        const { data: prog, error: progErr } = await supabase
            .from("pineapple_pass_user_challenge_progress")
            .select("active_challenge_id, current_progress, is_completed")
            .eq("user_id", user.id)
            .in("active_challenge_id", activeIds);

        if (!progErr && prog) {
            progressData = prog;
        }
    }

    const merged = activeChallenges.map(ac => {
        const userProg = progressData.find(p => p.active_challenge_id === ac.id);
        const chalData: any = Array.isArray(ac.challenge) ? ac.challenge[0] : ac.challenge;
        const requirement = chalData?.stat_requirement;
        const currentProgress = userProg?.current_progress || 0;

        return {
            ...ac,
            challenge: chalData,
            user_progress: {
                current: currentProgress,
                percent: Math.min(100, Math.round((currentProgress / (requirement || 1)) * 100)),
                is_completed: userProg?.is_completed || false
            }
        };
    });

    return { success: true, data: merged };
}

/**
 * Processes a claim strictly if progress >= requirement and grants the reward XP.
 */
export async function claimWeeklyChallengeReward(activeChallengeId: string) {
    const supabase = await createClient();

    // The database function checks the caller's progress and adds the XP in one transaction.
    const { data, error } = await supabase.rpc("claim_weekly_challenge", { p_active_challenge_id: activeChallengeId });

    if (error) return { success: false, error: error.message };
    if (!data?.success) return { success: false, error: (data?.error as string) || "Could not claim this challenge." };

    revalidatePath("/pineapple-pass");
    return { success: true };
}

/**
 * ADMIN: Fetches all templates to populate the Dashboard UI.
 */
export async function adminFetchWeeklyChallengeTemplates() {
    await requireAdmin();
    const supabase = createAdminClient();

    // 1. Get templates
    const { data: templates, error } = await supabase
        .from("pineapple_pass_weekly_challenges")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) return { success: false, error: error.message };

    // 2. Get currently active IDs to easily mark them in the UI
    const { data: active } = await supabase
        .from("pineapple_pass_active_challenges")
        .select("challenge_id, week_end_at")
        .lte("week_start_at", new Date().toISOString())
        .gte("week_end_at", new Date().toISOString());

    const activeIds = active ? active.map(a => a.challenge_id) : [];

    return {
        success: true,
        data: templates.map((t: any) => ({
            ...t,
            is_currently_active: activeIds.includes(t.id)
        }))
    };
}

/**
 * ADMIN: Creates a new challenge template.
 */
export async function adminCreateWeeklyChallengeTemplate(data: {
    title: string;
    description: string;
    stat_path_notation: string;
    stat_requirement: number;
    xp_reward: number;
    reset_on_death: boolean;
}) {
    await requireAdmin();
    const supabase = createAdminClient();
    const { error } = await supabase.from("pineapple_pass_weekly_challenges").insert(data);

    if (error) return { success: false, error: error.message };

    revalidatePath("/admin/pineapple-pass");
    return { success: true };
}

/**
 * ADMIN: Deletes a challenge template.
 */
export async function adminDeleteWeeklyChallengeTemplate(id: string) {
    await requireAdmin();
    const supabase = createAdminClient();
    const { error } = await supabase.from("pineapple_pass_weekly_challenges").delete().eq("id", id);

    if (error) return { success: false, error: error.message };

    revalidatePath("/admin/pineapple-pass");
    return { success: true };
}

/**
 * ADMIN: Updates an existing challenge template.
 */
export async function adminUpdateWeeklyChallengeTemplate(id: string, data: {
    title: string;
    description: string;
    stat_path_notation: string;
    stat_requirement: number;
    xp_reward: number;
    reset_on_death: boolean;
}) {
    await requireAdmin();
    const supabase = createAdminClient();
    const { error } = await supabase
        .from("pineapple_pass_weekly_challenges")
        .update(data)
        .eq("id", id);

    if (error) return { success: false, error: error.message };

    revalidatePath("/admin/pineapple-pass");
    return { success: true };
}

/**
 * ADMIN/HELPER: Fetches the current user's raw player stats JSON to help with building custom stat paths.
 */
export async function adminFetchCurrentUserStats() {
    const { user } = await requireAdmin();
    const adminSupabase = createAdminClient();

    // 1. Get their linked pz_username
    const { data: profile } = await adminSupabase
        .from("profiles")
        .select("pz_username")
        .eq("id", user.id)
        .single();

    if (!profile || !profile.pz_username) return { success: false, error: "No Zomboid character linked to profile." };

    // 2. Fetch their latest stats payload
    const { data: stats } = await adminSupabase
        .from("player_stats")
        .select("data")
        .eq("username", profile.pz_username)
        .single();

    if (!stats) return { success: false, error: "No Zomboid stats found for your character." };

    return { success: true, data: stats.data };
}

/**
 * Fetches all unclaimed rewards from past (inactive) passes that the user has eligible XP for.
 */
export async function fetchUnclaimedPastRewards() {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return { success: false, data: [] };

    try {
        // 1. Get all passes the user has progress in that are NOT currently the active published pass
        const { data: userProgressData, error: progErr } = await supabase
            .from("pineapple_pass_user_progress")
            .select(`
                total_xp,
                has_premium,
                pass:pineapple_passes(
                    id, 
                    status,
                    end_at,
                    seasons ( name, logo_url )
                )
            `)
            .eq("user_id", user.id);

        if (progErr) throw progErr;
        if (!userProgressData || userProgressData.length === 0) return { success: true, data: [] };

        const now = new Date().toISOString();

        // Filter out passes that are the currently active one
        // A pass is "past" if it's draft OR if it's published but end_at has passed.
        const pastPassProgress = userProgressData.filter((p: any) => {
            const pass = p.pass;
            if (!pass) return false;

            const isCurrentlyActive = pass.status === 'published' && (!pass.end_at || new Date(pass.end_at).toISOString() > now);
            return !isCurrentlyActive;
        });

        if (pastPassProgress.length === 0) return { success: true, data: [] };

        // Get claimed rewards for these passes
        const pastPassIds = pastPassProgress.map((p: any) => (p.pass as any).id);

        const { data: claimedRewards, error: claimsErr } = await supabase
            .from("pineapple_pass_rewards_claimed")
            .select("level_id")
            .eq("user_id", user.id)
            .in("pass_id", pastPassIds);

        if (claimsErr) throw claimsErr;

        const claimedSet = new Set(claimedRewards?.map(c => c.level_id) || []);

        // Fetch all levels for these past passes
        const { data: allLevels, error: levelsErr } = await supabase
            .from("pineapple_pass_levels")
            .select(`
                *,
                pz_item:pz_items ( display_name, icon_url, extra_data ),
                wm_detail:wm_details ( rarity, modifier_name, font_color, stats_multipliers, weapon_type )
            `)
            .in("pass_id", pastPassIds);

        if (levelsErr) throw levelsErr;

        // Fetch marketplace website cosmetics if needed
        const websiteCosmeticIds = allLevels
            ?.filter((l: any) => l.reward_category === "WEBSITE" && l.reward_data?.item_id)
            .map((l: any) => l.reward_data.item_id) || [];

        let cosmeticsMap = new Map();
        if (websiteCosmeticIds.length > 0) {
            const { data: cosmetics } = await supabase
                .from("marketplace_items")
                .select("id, asset_url")
                .in("id", websiteCosmeticIds);

            if (cosmetics) {
                cosmetics.forEach((c: any) => cosmeticsMap.set(c.id, c.asset_url));
            }
        }

        // 3. Match progress to levels and filter out claimed ones
        let unclaimedRewards: any[] = [];

        for (const prog of pastPassProgress) {
            const pass = prog.pass as any;
            const levelsForPass = allLevels?.filter((l: any) => l.pass_id === pass.id) || [];

            for (const level of levelsForPass) {
                // If claimed, skip
                if (claimedSet.has(level.id)) continue;

                // If not enough XP, skip
                if (prog.total_xp < level.xp_required) continue;

                // If premium but user doesn't have premium, skip
                if (level.track_type === 'PREMIUM' && !prog.has_premium) continue;

                // inject cosmetic asset
                let finalLevel = { ...level };
                if (level.reward_category === "WEBSITE" && level.reward_data?.item_id) {
                    finalLevel.asset_url = cosmeticsMap.get(level.reward_data.item_id) || null;
                }

                unclaimedRewards.push({
                    pass: pass,
                    level: finalLevel
                });
            }
        }

        return { success: true, data: unclaimedRewards };

    } catch (e: any) {
        console.error("fetchUnclaimedPastRewards error:", e);
        return { success: false, error: e.message };
    }
}
