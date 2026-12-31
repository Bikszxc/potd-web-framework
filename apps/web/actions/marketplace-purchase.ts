"use server"

import { createClient } from "@/utils/supabase/server"
import { createAdminClient } from "@/utils/supabase/admin"
import { getRankForUser } from "@/app/actions/rank-actions"
import { formatMoney, siteConfig } from "@/lib/site-config"
import { revalidatePath } from "next/cache"

export async function purchaseItem(itemId: string) {
    const supabase = await createClient()

    // 1. Authenticate User
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
        return { success: false, error: "You must be logged in to purchase items." }
    }

    // 2. Fetch Item Details
    const { data: item, error: itemError } = await supabase
        .from('marketplace_items')
        .select('*')
        .eq('id', itemId)
        .single()

    if (itemError || !item) {
        return { success: false, error: "Item not found." }
    }

    if (item.is_archived || !item.is_marketable) {
        return { success: false, error: "This item is no longer available." }
    }

    // 3. Check Ownership
    const { data: existingOwnership } = await supabase
        .from('user_inventory')
        .select('item_id')
        .eq('user_id', user.id)
        .eq('item_id', itemId)
        .maybeSingle()

    if (existingOwnership) {
        return { success: false, error: "You already own this item." }
    }

    // 4. Create Transaction (Async Queue)
    const { data: profile } = await supabase.from('profiles').select('pz_username, pulps').eq('id', user.id).single()

    if (!profile?.pz_username) {
        return { success: false, error: "Please link your survivor account first." }
    }

    // Only donors can buy
    const rank = await getRankForUser(profile.pz_username)

    if ((rank?.threshold_amount || 0) < siteConfig.donorThreshold) {
        return { success: false, error: `Marketplace is limited to Donors (Total Spend ${formatMoney(siteConfig.donorThreshold)} or more).` }
    }

    // Fast-Fail Check (Optimistic)
    if ((profile.pulps ?? 0) < item.price_pulps) {
        return { success: false, error: "Insufficient funds (Cached). Processing halted." }
    }

    // Insert Queue Request. Players cannot insert these rows themselves, otherwise they could skip
    // the checks above. The database fills in the price, and the bridge checks the real balance.
    const { data: tx, error: txError } = await createAdminClient()
        .from('marketplace_transactions')
        .insert({
            user_id: user.id,
            pz_username: profile.pz_username,
            item_id: item.id,
            price: item.price_pulps,
            item_type: item.type,
            status: 'PENDING'
        })
        .select()
        .single();

    // A unique index allows one open purchase per player and item
    if (txError?.code === '23505') {
        return { success: false, error: "This purchase is already being processed." }
    }

    if (txError || !tx) {
        console.error("Tx Insert Error:", txError);
        return { success: false, error: "Failed to initialize transaction." }
    }

    // 5. Poll for Result (Max 5 seconds)
    const MAX_RETRIES = 10;
    const DELAY_MS = 500;

    for (let i = 0; i < MAX_RETRIES; i++) {
        await new Promise(r => setTimeout(r, DELAY_MS));

        const { data: updatedTx } = await supabase
            .from('marketplace_transactions')
            .select('status, error')
            .eq('id', tx.id)
            .single();

        if (updatedTx?.status === 'COMPLETED') {
            revalidatePath('/marketplace');
            revalidatePath('/profile');
            return { success: true };
        }

        if (updatedTx?.status === 'FAILED') {
            return { success: false, error: updatedTx.error || "Transaction declined by bank." };
        }
    }

    return { success: false, error: "Transaction timed out. Check your inventory later." }
}
