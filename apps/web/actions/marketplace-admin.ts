"use server"

import { createClient } from "@/utils/supabase/server"
import { requireAdmin } from "@/lib/admin"
import { revalidatePath } from "next/cache"

export type MarketplaceItem = {
    id: string
    type: 'avatar_border' | 'profile_banner' | 'bundle'
    name: string
    description?: string
    asset_url: string
    price_pulps: number
    purchase_count: number
    is_premium: boolean
    is_archived: boolean
    is_marketable: boolean
    colors?: string[]
    themes?: MarketplaceTheme[]
    metadata: any
    bundle_items?: MarketplaceItem[]
}

export type MarketplaceTheme = {
    id: string
    name: string
    icon: string
    created_at: string
}

export async function getThemes() {
    const supabase = await createClient()
    const { data, error } = await supabase
        .from('marketplace_themes')
        .select('*')
        .order('name', { ascending: true })

    if (error) {
        console.error("Error fetching themes:", error)
        return []
    }
    return data as MarketplaceTheme[]
}

export async function createTheme(name: string, icon: string) {
    const { supabase } = await requireAdmin()
    const { data, error } = await supabase
        .from('marketplace_themes')
        .insert({ name, icon })
        .select()
        .single()

    if (error) return { error: error.message }
    revalidatePath('/admin/marketplace')
    return { success: true, data }
}

export async function getAdminMarketplaceItems() {
    const { supabase } = await requireAdmin()

    // Fetch items with themes
    const { data, error } = await supabase
        .from('marketplace_items')
        .select(`
            *,
            themes:marketplace_item_themes(
                theme:marketplace_themes(*)
            )
        `)
        .order('created_at', { ascending: false })

    if (error) {
        console.error("Error fetching items:", error)
        return []
    }

    // Transform data to flatten the nested theme structure
    // Supabase returns: themes: [{ theme: { id: ..., name: ... } }, ...]
    // We want: themes: [{ id: ..., name: ... }, ...]
    const formattedData = data.map((item: any) => ({
        ...item,
        themes: item.themes?.map((t: any) => t.theme) || []
    }))

    return formattedData as MarketplaceItem[]
}

export async function upsertMarketplaceItem(item: Partial<MarketplaceItem>, themeIds?: string[]) {
    const { supabase } = await requireAdmin()

    // Simple validation
    if (!item.name || !item.type || !item.asset_url) {
        return { error: "Missing required fields" }
    }

    // Remove themes from item payload as it's not a column on marketplace_items
    const { themes, ...itemData } = item

    const payload = {
        ...itemData,
        updated_at: new Date().toISOString()
    }

    // 1. Upsert the Item
    const { data: savedItem, error } = await supabase
        .from('marketplace_items')
        .upsert(payload)
        .select()
        .single()

    if (error) {
        console.error("Error upserting item:", error)
        return { error: error.message }
    }

    // 2. Manage Themes (if provided)
    if (themeIds) {
        // First delete existing associations
        const { error: deleteError } = await supabase
            .from('marketplace_item_themes')
            .delete()
            .eq('item_id', savedItem.id)

        if (deleteError) {
            console.error("Error clearing old themes:", deleteError)
            // Continue to try inserting new ones? Or return error?
        }

        // Insert new associations
        if (themeIds.length > 0) {
            const themeInserts = themeIds.map(themeId => ({
                item_id: savedItem.id,
                theme_id: themeId
            }))

            const { error: insertError } = await supabase
                .from('marketplace_item_themes')
                .insert(themeInserts)

            if (insertError) {
                console.error("Error linking themes:", insertError)
                return { error: "Item saved but themes failed: " + insertError.message }
            }
        }
    }

    revalidatePath('/admin/marketplace')
    revalidatePath('/marketplace')
    return { success: true, data: savedItem }
}

export async function archiveMarketplaceItem(id: string, is_archived: boolean) {
    const { supabase } = await requireAdmin()

    const { error } = await supabase
        .from('marketplace_items')
        .update({ is_archived })
        .eq('id', id)

    if (error) {
        return { error: error.message }
    }

    revalidatePath('/admin/marketplace')
    revalidatePath('/marketplace')
    return { success: true }
}

// --- Bundles ---



async function resolveBundleMetadata(supabase: any, bannerId: string, borderId: string) {
    // Fetch details for banner and border to inherit themes/colors
    const { data: items } = await supabase
        .from('marketplace_items')
        .select('colors, themes:marketplace_item_themes(theme_id)')
        .in('id', [bannerId, borderId])

    const colors = new Set<string>()
    const themeIds = new Set<string>()

    items?.forEach((i: any) => {
        i.colors?.forEach((c: string) => colors.add(c))
        i.themes?.forEach((t: any) => themeIds.add(t.theme_id))
    })

    return {
        colors: Array.from(colors),
        themeIds: Array.from(themeIds)
    }
}

export async function createBundle(
    bundleData: Partial<MarketplaceItem>,
    bannerId: string,
    borderId: string
) {
    const { supabase } = await requireAdmin()

    if (!bundleData.name || !bundleData.price_pulps || !bundleData.asset_url) {
        return { error: "Missing required bundle fields" }
    }

    // Resolve inherited metadata
    const { colors, themeIds } = await resolveBundleMetadata(supabase, bannerId, borderId)

    // 1. Create Bundle Item
    const payload = {
        ...bundleData,
        type: 'bundle',
        colors, // Save inherited colors
        updated_at: new Date().toISOString()
    }

    const { data: bundleItem, error: itemError } = await supabase
        .from('marketplace_items')
        .insert(payload)
        .select()
        .single()

    if (itemError) {
        console.error("Error creating bundle item:", itemError)
        return { error: itemError.message }
    }

    // 2. Add Contents
    const contents = [
        { bundle_id: bundleItem.id, item_id: bannerId },
        { bundle_id: bundleItem.id, item_id: borderId }
    ]

    const { error: contentsError } = await supabase
        .from('marketplace_bundle_contents')
        .insert(contents)

    if (contentsError) {
        console.error("Error adding bundle contents:", contentsError)
        await supabase.from('marketplace_items').delete().eq('id', bundleItem.id)
        return { error: "Failed to add bundle contents: " + contentsError.message }
    }

    // 3. Save Inherited Themes
    if (themeIds.length > 0) {
        const themeInserts = themeIds.map(themeId => ({
            item_id: bundleItem.id,
            theme_id: themeId
        }))
        await supabase.from('marketplace_item_themes').insert(themeInserts)
    }

    revalidatePath('/admin/marketplace')
    return { success: true, data: bundleItem }
}

export async function updateBundle(
    bundleId: string,
    bundleData: Partial<MarketplaceItem>,
    bannerId: string,
    borderId: string
) {
    const { supabase } = await requireAdmin()

    if (!bundleData.name || !bundleData.price_pulps) {
        return { error: "Missing required bundle fields" }
    }

    // Resolve inherited metadata
    const { colors, themeIds } = await resolveBundleMetadata(supabase, bannerId, borderId)

    // 1. Update Bundle Item
    const payload = {
        name: bundleData.name,
        description: bundleData.description,
        price_pulps: bundleData.price_pulps,
        asset_url: bundleData.asset_url, // Allow updating asset if needed (handled by logic calling this)
        colors,
        updated_at: new Date().toISOString()
    }

    const { error: itemError } = await supabase
        .from('marketplace_items')
        .update(payload)
        .eq('id', bundleId)

    if (itemError) return { error: itemError.message }

    // 2. Update Contents (Replace)
    await supabase.from('marketplace_bundle_contents').delete().eq('bundle_id', bundleId)
    const contents = [
        { bundle_id: bundleId, item_id: bannerId },
        { bundle_id: bundleId, item_id: borderId }
    ]
    const { error: contentsError } = await supabase.from('marketplace_bundle_contents').insert(contents)
    if (contentsError) return { error: "Failed to update contents: " + contentsError.message }

    // 3. Update Themes (Replace)
    await supabase.from('marketplace_item_themes').delete().eq('item_id', bundleId)
    if (themeIds.length > 0) {
        const themeInserts = themeIds.map(themeId => ({
            item_id: bundleId,
            theme_id: themeId
        }))
        await supabase.from('marketplace_item_themes').insert(themeInserts)
    }

    revalidatePath('/admin/marketplace')
    return { success: true }
}

export async function getBundleContents(bundleId: string) {
    const { supabase } = await requireAdmin()
    const { data, error } = await supabase
        .from('marketplace_bundle_contents')
        .select('*, item:marketplace_items(*)')
        .eq('bundle_id', bundleId)

    if (error) return []
    return data
}

// --- Collections ---

export type MarketplaceCollection = {
    id: string
    name: string
    description?: string
    banner_url?: string
    is_visible: boolean
    items?: any[]
}

export async function getCollections() {
    const { supabase } = await requireAdmin()
    const { data, error } = await supabase
        .from('marketplace_collections')
        .select(`
            *,
            items:marketplace_collection_items(item_id)
        `)
        .order('created_at', { ascending: false })

    if (error) return []
    return data as MarketplaceCollection[]
}

export async function upsertCollection(
    collection: Partial<MarketplaceCollection>,
    itemIds: string[]
) {
    const { supabase } = await requireAdmin()

    // 1. Upsert Collection
    const { data: savedCollection, error: collectionError } = await supabase
        .from('marketplace_collections')
        .upsert({
            id: collection.id,
            name: collection.name,
            description: collection.description,
            banner_url: collection.banner_url,
            is_visible: collection.is_visible,
            updated_at: new Date().toISOString()
        })
        .select()
        .single()

    if (collectionError) return { error: collectionError.message }

    // 2. Update Items (Replace all)
    // First delete existing
    await supabase.from('marketplace_collection_items').delete().eq('collection_id', savedCollection.id)

    // Then insert new
    if (itemIds.length > 0) {
        const itemsPayload = itemIds.map((itemId, index) => ({
            collection_id: savedCollection.id,
            item_id: itemId,
            sort_order: index
        }))

        const { error: itemsError } = await supabase
            .from('marketplace_collection_items')
            .insert(itemsPayload)

        if (itemsError) return { error: "Collection created but items failed: " + itemsError.message }
    }

    revalidatePath('/admin/marketplace')
    return { success: true, data: savedCollection }
}
