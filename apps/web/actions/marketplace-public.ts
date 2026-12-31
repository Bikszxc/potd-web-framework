"use server"

import { createClient } from "@/utils/supabase/server"
import { MarketplaceItem, MarketplaceTheme } from "./marketplace-admin"

export type MarketplaceFilters = {
    types?: string[]
    colors?: string[]
    themeIds?: string[]
    sort?: string
    search?: string
}

export async function getPublicMarketplaceItems(filters: MarketplaceFilters) {
    const supabase = await createClient()

    // Base Query
    let baseQuery = supabase.from('marketplace_items').select(
        filters.themeIds && filters.themeIds.length > 0
            ? `*, item_themes:marketplace_item_themes!inner(theme:marketplace_themes(*)), bundle_contents:marketplace_bundle_contents!marketplace_bundle_contents_bundle_id_fkey(item:marketplace_items!marketplace_bundle_contents_item_id_fkey(*))`
            : `*, item_themes:marketplace_item_themes(theme:marketplace_themes(*)), bundle_contents:marketplace_bundle_contents!marketplace_bundle_contents_bundle_id_fkey(item:marketplace_items!marketplace_bundle_contents_item_id_fkey(*))`
    ).eq('is_archived', false).eq('is_marketable', true)

    if (filters.types?.length) baseQuery = baseQuery.in('type', filters.types)
    if (filters.colors?.length) baseQuery = baseQuery.overlaps('colors', filters.colors)
    if (filters.themeIds?.length) baseQuery = baseQuery.in('item_themes.theme_id', filters.themeIds)
    if (filters.search) baseQuery = baseQuery.ilike('name', `%${filters.search}%`)

    // Sorting
    switch (filters.sort) {
        case 'price_asc':
            baseQuery = baseQuery.order('price_pulps', { ascending: true })
            break
        case 'price_desc':
            baseQuery = baseQuery.order('price_pulps', { ascending: false })
            break
        case 'popularity':
            baseQuery = baseQuery.order('purchase_count', { ascending: false })
            break
        case 'recently_added':
        default:
            baseQuery = baseQuery.order('created_at', { ascending: false })
            break
    }

    const { data, error } = await baseQuery

    if (error) {
        console.error("Error fetching filtered items:", error)
        return []
    }

    // Flatten themes
    const items = data.map((item: any) => ({
        ...item,
        themes: item.item_themes?.map((it: any) => it.theme) || [],
        bundle_items: item.bundle_contents?.map((bc: any) => bc.item) || []
    }))

    return items as MarketplaceItem[]
}

export async function getAllThemes() {
    const supabase = await createClient()
    const { data } = await supabase
        .from('marketplace_themes')
        .select(`
            *,
            marketplace_item_themes!inner(
                item:marketplace_items!inner(id)
            )
        `)
        .eq('marketplace_item_themes.item.is_archived', false)
        .eq('marketplace_item_themes.item.is_marketable', true)
        .order('name')

    // Remove the extra relation property coming from the join
    const themes = data?.map(({ marketplace_item_themes, ...theme }: any) => theme) || []

    return themes as MarketplaceTheme[]
}

export async function getPublicCollections() {
    const supabase = await createClient()

    // Fetch collections and their items with all relations
    const { data, error } = await supabase
        .from('marketplace_collections')
        .select(`
            *,
            collection_items:marketplace_collection_items(
                sort_order,
                item:marketplace_items(
                    *,
                    item_themes:marketplace_item_themes(theme:marketplace_themes(*)),
                    bundle_contents:marketplace_bundle_contents!marketplace_bundle_contents_bundle_id_fkey(item:marketplace_items!marketplace_bundle_contents_item_id_fkey(*))
                )
            )
        `)
        .eq('is_visible', true)
        .order('created_at', { ascending: false })

    if (error) {
        console.error("Error fetching collections:", error)
        return []
    }

    // Transform to clean structure
    const collections = data.map((collection: any) => ({
        ...collection,
        items: collection.collection_items
            ?.sort((a: any, b: any) => a.sort_order - b.sort_order)
            .filter((ci: any) => ci.item.is_marketable && !ci.item.is_archived)
            .map((ci: any) => ({
                ...ci.item,
                themes: ci.item.item_themes?.map((it: any) => it.theme) || [],
                bundle_items: ci.item.bundle_contents?.map((bc: any) => bc.item) || []
            })) || []
    }))

    return collections
}
