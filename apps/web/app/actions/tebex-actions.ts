'use server';

import { createClient } from '@/utils/supabase/server';
import { TebexMapping } from '@/types/tebex-mapping';
import { STORE_STATUS_KEY, TebexCategory, TebexPackage } from '@/types/tebex';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin';
import { escapeLike, quoteFilterValue } from '@/lib/postgrest';
import { siteConfig } from '@/lib/site-config';


export async function getTebexMappings() {
    const supabase = await createClient();
    const { data, error } = await supabase
        .from('tebex_package_mappings')
        .select('*')
        .order('package_id', { ascending: true });

    if (error) {
        console.error('Error fetching mappings:', error);
        return [];
    }
    return data as TebexMapping[];
}

export async function createTebexMapping(formData: FormData) {
    const { supabase } = await requireAdmin();
    const package_id = parseInt(formData.get('package_id') as string);
    const package_name = formData.get('package_name') as string;
    const command_type = formData.get('command_type') as string;
    const command_data = formData.get('command_data') as string;
    const rank_color = (formData.get('rank_color') as string) || '#ffffff';
    const custom_price = parseFloat(formData.get('custom_price') as string || '0');
    const perks_json = formData.get('perks_list') as string;
    const perks_list = perks_json ? JSON.parse(perks_json) : [];

    const { error } = await supabase.from('tebex_package_mappings').insert({
        package_id,
        package_name,
        command_type,
        command_data,
        rank_color,
        custom_price,
        perks_list
    });

    if (error) throw new Error(error.message);
    revalidatePath('/admin/tebex');
}

export async function updatePackageColor(packageId: number, color: string) {
    const { supabase } = await requireAdmin();
    const { error } = await supabase
        .from('tebex_package_mappings')
        .update({ rank_color: color })
        .eq('package_id', packageId);

    if (error) throw new Error(error.message);
    revalidatePath('/admin/tebex');
    revalidatePath('/store');
}

export async function deleteTebexMapping(id: number) {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from('tebex_package_mappings').delete().eq('id', id);
    if (error) throw new Error(error.message);
    revalidatePath('/admin/tebex');
}

export async function updatePackagePrice(packageId: number, price: number) {
    const { supabase } = await requireAdmin();
    const { error } = await supabase
        .from('tebex_package_mappings')
        .update({ custom_price: price })
        .eq('package_id', packageId);

    if (error) throw new Error(error.message);
    revalidatePath('/admin/tebex');
}

export async function updatePackagePerks(packageId: number, perks: string[]) {
    const { supabase } = await requireAdmin();
    const { error } = await supabase
        .from('tebex_package_mappings')
        .update({ perks_list: perks })
        .eq('package_id', packageId);

    if (error) throw new Error(error.message);
    revalidatePath('/admin/tebex');
    revalidatePath('/store');
}

export async function getUserPackages(username: string): Promise<number[] | null> {
    const supabase = await createClient();
    const { data, error } = await supabase
        .from('tebex_purchases')
        .select('package_id')
        .eq('username', username);

    if (error) {
        console.error('[TEBEX LOCAL DB LOOKUP ERROR]', error);
        return null;
    }
    return data.map(row => Number(row.package_id));
}

export async function getStoreData(ip?: string): Promise<TebexCategory[] | null> {
    const publicToken = process.env.TEBEX_PUBLIC_TOKEN;
    const secretKey = process.env.TEBEX_SECRET_KEY;
    if (!publicToken) return [];

    try {
        const url = new URL(`https://headless.tebex.io/api/accounts/${publicToken}/categories`);
        url.searchParams.set('includePackages', '1');
        if (ip && ip !== '127.0.0.1') {
            url.searchParams.set('ipAddress', ip);
            url.searchParams.set('ip', ip);
            if (!ip.includes(':')) {
                url.searchParams.set('ip_address', ip);
            }
        }

        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
        };

        if (secretKey) {
            const auth = Buffer.from(`${publicToken}:${secretKey}`).toString('base64');
            headers['Authorization'] = `Basic ${auth}`;
        }

        const res = await fetch(url.toString(), {
            headers,
            cache: 'no-store'
        });

        if (!res.ok) {
            const errorText = await res.text();
            console.error(`[TEBEX API ERROR] ${res.status}: ${errorText}`);
            throw new Error(`Failed to fetch categories: ${res.status}`);
        }

        const json = await res.json();
        return json.data || [];

    } catch (err) {
        console.error('[TEBEX STORE FATAL]', err);
        return null;
    }
}

export async function configureTebexPackage(
    packageId: number,
    packageName: string,
    rankColor: string,
    commands: { type: string; data: string }[],
    customPrice: number = 0,
    perks: string[] = []
) {
    const { supabase } = await requireAdmin();

    if (commands.length === 0) {
        throw new Error("At least one action is required");
    }

    const rows = commands.map(cmd => ({
        package_id: packageId,
        package_name: packageName,
        command_type: cmd.type,
        command_data: cmd.data,
        rank_color: rankColor,
        custom_price: customPrice,
        perks_list: perks
    }));

    const { error } = await supabase.from('tebex_package_mappings').insert(rows);

    if (error) throw new Error(error.message);
    revalidatePath('/admin/tebex');
}

export async function getAllTebexPurchases(page = 1, search = '') {
    const { supabase } = await requireAdmin();
    const PAGE_SIZE = 15;
    const start = (page - 1) * PAGE_SIZE;
    const end = start + PAGE_SIZE - 1;

    let query = supabase
        .from('tebex_purchases')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range(start, end);

    if (search) {
        const pattern = quoteFilterValue(`%${escapeLike(search)}%`);
        query = query.or(`username.ilike.${pattern},transaction_id.ilike.${pattern},package_name.ilike.${pattern}`);
    }

    const { data, count, error } = await query;

    if (error) {
        console.error('Error fetching purchases:', error);
        return { data: [], total: 0 };
    }

    return { data, total: count || 0 };
}

// ------------------------------------------
// Milestone Refactor Actions
// ------------------------------------------

// Fetch all levels with their rewards included
export async function getMilestoneLevels() {
    const supabase = await createClient();
    // Supabase join syntax: select parents + children
    const { data, error } = await supabase
        .from('tebex_milestone_levels')
        .select(`
            *,
            rewards: tebex_milestone_rewards (*)
        `)
        .order('threshold_amount', { ascending: true });

    if (error) {
        console.error('Error fetching milestone levels:', error);
        return [];
    }
    return data;
}

// Create a new Level (e.g. "Platinum" @ 3000)
export async function createMilestoneLevel(
    name: string,
    threshold: number,
    imageUrl: string,
    rewards: { type: string, data: string }[],
    rankColor: string = "#fed405",
    description?: string,
    perksList: string[] = []
) {
    const { supabase } = await requireAdmin();

    // 1. Create Level
    const { data: level, error: levelError } = await supabase
        .from('tebex_milestone_levels')
        .insert({
            name,
            threshold_amount: threshold,
            image_url: imageUrl,
            rank_color: rankColor,
            description,
            perks_list: perksList
        })
        .select()
        .single();

    if (levelError) throw new Error(levelError.message);

    // 2. Add Rewards if any
    if (rewards.length > 0) {
        const rows = rewards.map(r => ({
            level_id: level.id,
            command_type: r.type,
            command_data: r.data
        }));

        const { error: rewardError } = await supabase.from('tebex_milestone_rewards').insert(rows);
        if (rewardError) throw new Error("Created level but failed to add rewards: " + rewardError.message);
    }

    revalidatePath('/admin/tebex');
    revalidatePath('/store'); // Revalidate store too
    return level;
}

// Update an existing Level
export async function updateMilestoneLevel(id: number, updates: {
    name?: string,
    threshold_amount?: number,
    image_url?: string,
    rank_color?: string,
    description?: string,
    perks_list?: string[]
}) {
    const { supabase } = await requireAdmin();

    const { data, error } = await supabase
        .from('tebex_milestone_levels')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

    if (error) throw new Error(error.message);

    revalidatePath('/admin/tebex');
    revalidatePath('/store');
    return data;
}

// Delete a Level (Cascades to rewards)
export async function deleteMilestoneLevel(id: number) {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from('tebex_milestone_levels').delete().eq('id', id);
    if (error) throw new Error(error.message);
    revalidatePath('/admin/tebex');
}

// Add a single reward to an existing level
export async function addMilestoneReward(levelId: number, type: string, data: string) {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from('tebex_milestone_rewards').insert({
        level_id: levelId,
        command_type: type,
        command_data: data
    });

    if (error) throw new Error(error.message);
    revalidatePath('/admin/tebex');
}

// Delete a single reward
export async function deleteMilestoneReward(id: number) {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.from('tebex_milestone_rewards').delete().eq('id', id);
    if (error) throw new Error(error.message);
    revalidatePath('/admin/tebex');
}

// ------------------------------------------
// Top Donators Logic
// ------------------------------------------

export async function getTopDonators(limit = 5) {
    const supabase = await createClient();

    // 1. Fetch all purchases (raw data) to aggregate in JS
    const { data: purchases, error } = await supabase
        .from('tebex_purchases')
        .select('username, price_paid');

    if (error) {
        console.error('Error fetching aggregated purchases:', error);
        return [];
    }

    // 2. Aggregate Spend
    const spendMap = new Map<string, number>();
    purchases.forEach(p => {
        const amount = Number(p.price_paid) || 0;
        const u = p.username?.trim(); // normalize?
        if (u) {
            spendMap.set(u, (spendMap.get(u) || 0) + amount);
        }
    });

    // 3. Sort and slice
    const sortedDonors = Array.from(spendMap.entries())
        .map(([username, total_spend]) => ({ username, total_spend }))
        .sort((a, b) => b.total_spend - a.total_spend)
        .slice(0, limit);

    if (sortedDonors.length === 0) return [];

    // 4. Fetch Profiles for these donors
    const usernames = sortedDonors.map(d => d.username);
    const { data: profiles } = await supabase
        .from('profiles')
        .select('username, pz_username, avatar_url')
        .in('pz_username', usernames);

    // 5. Fetch Milestones to calculate rank
    const levels = await getMilestoneLevels();
    const sortedLevels = [...(levels || [])].sort((a, b) => a.threshold_amount - b.threshold_amount);

    // 6. Merge Data
    const results = sortedDonors.map(donor => {
        // Find profile match (Case insensitive match preferred but for now exact or loose)
        const profile = profiles?.find(p =>
            p.pz_username?.toLowerCase() === donor.username.toLowerCase()
        );

        // Compute Rank
        const currentRank = sortedLevels.slice().reverse().find(l => donor.total_spend >= l.threshold_amount);

        return {
            username: donor.username,
            pz_username: profile?.pz_username || donor.username,
            avatar_url: profile?.avatar_url || null,
            total_spend: donor.total_spend,
            rank: currentRank ? {
                name: currentRank.name,
                image_url: currentRank.image_url,
                rank_color: currentRank.rank_color
            } : undefined
        };
    });

    return results;
}

export async function getRecentPurchases(limit: number = 10) {
    const supabase = await createClient();

    // Fetch recent purchases
    const { data: purchases, error } = await supabase
        .from('tebex_purchases')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit);

    if (error) {
        console.error('Error fetching recent purchases:', error);
        return [];
    }

    if (purchases.length === 0) return [];

    // Fetch avatars
    const usernames = Array.from(new Set(purchases.map(p => p.username)));
    const { data: profiles } = await supabase
        .from('profiles')
        .select('username, pz_username, avatar_url')
        .in('pz_username', usernames);

    return purchases.map(p => {
        const profile = profiles?.find(prof =>
            prof.pz_username?.toLowerCase() === p.username.toLowerCase()
        );
        return {
            ...p,
            pz_username: profile?.pz_username || p.username,
            avatar_url: profile?.avatar_url || null
        };
    });
}

// ------------------------------------------
// Store Settings
// ------------------------------------------

export async function getTebexStoreStatus(): Promise<boolean> {
    const supabase = await createClient();
    const { data, error } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', STORE_STATUS_KEY)
        .single();

    if (error) {
        if (error.code === 'PGRST116') { // No rows found
            return true; // Default to enabled if not set
        }
        console.error('Error fetching store status:', error);
        return true;
    }

    return (data.value as any)?.enabled ?? true;
}

export async function updateTebexStoreStatus(enabled: boolean) {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.rpc('upsert_system_setting', {
        setting_key: STORE_STATUS_KEY,
        setting_value: { enabled }
    });

    if (error) {
        console.error('Error updating store status:', error);
        throw new Error(error.message);
    }

    revalidatePath('/admin/tebex');
    revalidatePath('/store');
    return { success: true };
}

export async function createManualDonation(username: string, amount: number, note: string = "Manual Sync", createdAt?: string) {
    const { supabase } = await requireAdmin();

    const payload: any = {
        username: username.trim(),
        price_paid: amount,
        package_name: note,
        package_id: 0, // 0 for manual
        transaction_id: `MANUAL-${Math.random().toString(36).substring(2, 10).toUpperCase()}`,
        currency: siteConfig.currency
    };

    if (createdAt) {
        payload.created_at = createdAt;
    }

    const { error } = await supabase
        .from('tebex_purchases')
        .insert(payload);

    if (error) {
        console.error('Error creating manual donation:', error);
        throw new Error(error.message);
    }

    revalidatePath('/admin/tebex');
    revalidatePath('/store');
    revalidatePath('/leaderboards');

    return { success: true };
}

// ------------------------------------------
// SERVER-SIDE MILESTONE SIMULATION
// ------------------------------------------

export async function previewMilestoneAfterPurchase(packageId: number) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        return { error: "User not authenticated" };
    }

    // 1. Get User Profile for Username (to query purchases)
    const { data: profile } = await supabase
        .from('profiles')
        .select('pz_username')
        .eq('id', user.id)
        .single();

    if (!profile?.pz_username) {
        return { error: "Profile incomplete" };
    }

    const username = profile.pz_username;

    // 2. Calculate Current Spend (Server-Side)
    const { data: purchases } = await supabase
        .from('tebex_purchases')
        .select('price_paid')
        .eq('username', username);

    const currentSpend = purchases?.reduce((acc, curr) => acc + Number(curr.price_paid || 0), 0) || 0;

    // 3. Get Package Price
    // Try to find custom price mapping first
    const { data: mapping } = await supabase
        .from('tebex_package_mappings')
        .select('custom_price')
        .eq('package_id', packageId)
        .single();

    let packagePrice = 0;
    if (mapping && mapping.custom_price > 0) {
        packagePrice = mapping.custom_price;
    } else {
        // Fallback: Fetch directly from Tebex API (or we can trust client to pass a hint, but we want server simulation)
        // For efficiency, we'll fetch store data (cached) and find the package
        const storeData = await getStoreData();
        const flatPackages = storeData?.flatMap((cat: TebexCategory) => cat.packages) || [];
        const pkg = flatPackages.find(p => p.id === packageId);
        packagePrice = Number(pkg?.total_price || 0);
    }

    const newTotal = currentSpend + packagePrice;

    // 4. Determine Milestones
    const levels = await getMilestoneLevels();
    const sortedLevels = [...(levels || [])].sort((a, b) => a.threshold_amount - b.threshold_amount);

    const previousMilestone = sortedLevels.slice().reverse().find(l => currentSpend >= l.threshold_amount);
    const newMilestone = sortedLevels.slice().reverse().find(l => newTotal >= l.threshold_amount);

    // 5. Determine Next Milestone (for progress bar)
    const nextMilestone = sortedLevels.find(l => l.threshold_amount > newTotal);

    // 6. Determine State
    const type = (newMilestone?.id !== previousMilestone?.id) ? 'UPGRADE' : 'SAME';

    return {
        type,
        milestone: newMilestone || null,
        newTotal: newTotal,
        nextMilestone: nextMilestone || null
    };
}

// ------------------------------------------
// Monthly Goal Logic
// ------------------------------------------

export async function getMonthlyGoalStatus() {
    const supabase = await createClient();

    // 1. Get current month range
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    // end of month: day 0 of next month
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).toISOString();

    // 2. Fetch Total Spend for this Month
    const { data: purchases, error: purchaseError } = await supabase
        .from('tebex_purchases')
        .select('price_paid')
        .gte('created_at', startOfMonth)
        .lte('created_at', endOfMonth);

    if (purchaseError) {
        console.error('Error fetching monthly purchases:', purchaseError);
        return { total: 0, target: 50000 };
    }

    const total = purchases?.reduce((sum, p) => sum + (Number(p.price_paid) || 0), 0) || 0;

    // 3. Fetch Target from System Settings
    const { data: setting, error: settingError } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', 'monthly_goal_target')
        .single();

    let target = 50000; // Default
    if (setting?.value) {
        const val = setting.value as any;
        if (typeof val?.amount === 'number') {
            target = val.amount;
        }
    }

    return { total, target };
}

export async function updateMonthlyGoalTarget(amount: number) {
    const { supabase } = await requireAdmin();
    const { error } = await supabase.rpc('upsert_system_setting', {
        setting_key: 'monthly_goal_target',
        setting_value: { amount }
    });

    if (error) {
        console.error('Error updating monthly goal:', error);
        throw new Error(error.message);
    }

    revalidatePath('/store');
    revalidatePath('/admin/tebex');
}
