import { createClient } from "@/utils/supabase/server"
import { MarketplaceItem } from "@/actions/marketplace-admin"
import { isAdmin } from "@/lib/access-control"
import { getAdminRoleId } from "@/lib/admin"
import { getPublicMarketplaceItems, getAllThemes, getPublicCollections } from "@/actions/marketplace-public"
import { MarketplaceItemCard } from "@/components/marketplace/marketplace-item-card"
import { MarketplaceNav } from "@/components/marketplace/marketplace-nav"
import { MarketplaceFilters } from "@/components/marketplace/marketplace-filters"
import { Badge } from "@/components/ui/badge"
import { Coins, ShoppingBag, Sparkles, Search } from "lucide-react"

export const dynamic = "force-dynamic"

export default async function MarketplacePage({
    searchParams,
}: {
    searchParams: Promise<{
        tab?: string;
        sort?: string;
        types?: string;
        colors?: string;
        themes?: string;
        page?: string;
    }>
}) {
    const supabase = await createClient()
    const resolvedParams = await searchParams
    const {
        tab = "all",
        sort = "recently_added",
        types = "",
        colors = "",
        themes = ""
    } = resolvedParams

    // 1. Get User Session & Profile
    const { data: { user } } = await supabase.auth.getUser()

    let userPulps = 0
    let ownedItemIds: string[] = []
    let currentUser: any = null
    let isAdminUser = false

    if (user) {
        // Simplified select to avoid missing column errors
        const { data: profile } = await supabase
            .from('profiles')
            .select('pulps, username, pz_username, avatar_url, discord_roles')
            .eq('id', user.id)
            .single()

        if (profile) {
            userPulps = profile.pulps ?? 0

            // Fetch Rank
            const { getRankForUser } = await import("@/app/actions/rank-actions")
            const rankData = await getRankForUser(profile.pz_username)

            // Fallback for bio/faction since we aren't fetching them to be safe
            currentUser = {
                ...profile,
                id: user.id,
                faction: "Survivor",
                bio: "Ready to survive.",
                rank: rankData?.name || "Survivor",
                rank_threshold: rankData?.threshold_amount || 0
            }
        }

        isAdminUser = isAdmin(profile, await getAdminRoleId())

        const { data: inventory } = await supabase
            .from('user_inventory')
            .select('item_id')
            .eq('user_id', user.id)

        if (inventory) ownedItemIds = inventory.map((i: any) => i.item_id)
    }

    // 2. Prepare Filters
    const isCollectionView = tab === "collections" // Legacy check, but we want collections on 'all'
    const hasActiveFilters = !!(types || colors || themes || (sort && sort !== 'recently_added'))
    const showCollections = (tab === "all" || tab === "collections") && !hasActiveFilters
    const typeFilters = types ? types.split(',') : (tab !== 'all' && !isCollectionView ? [tab] : [])

    const dataFilters = {
        types: typeFilters.length > 0 ? typeFilters : (types ? types.split(',') : undefined),
        colors: colors ? colors.split(',') : undefined,
        themeIds: themes ? themes.split(',') : undefined,
        sort
    }

    // 3. Fetch Data
    const [items, allThemes] = await Promise.all([
        getPublicMarketplaceItems(dataFilters),
        getAllThemes()
    ])

    // Fetch Collections if needed (for main page)
    let collections: any[] = []
    if (showCollections) {
        collections = await getPublicCollections()
    }

    // Deduplicate items already shown in collections
    const collectionItemIds = new Set(collections.flatMap(c => c.items?.map((i: any) => i.id) || []))
    const filteredItems = items.filter(item => !collectionItemIds.has(item.id))

    // We use a fixed height container to enable inner scrolling panels
    return (
        <div className="container mx-auto px-4 h-[calc(100vh-2rem)] flex flex-col overflow-hidden text-sm md:text-base">

            {/* Header Section (Static) */}
            <div className="flex-none pt-8 pb-6 border-b border-white/5 space-y-6 z-10 bg-background">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                        <h1 className="text-4xl font-extrabold tracking-tight text-white flex items-center gap-3">
                            <Sparkles className="h-10 w-10 text-primary" />
                            Cosmetics Store
                        </h1>
                        <p className="text-zinc-400 mt-2 text-lg">
                            Customize your identity with exclusive borders and banners.
                        </p>
                    </div>

                    {/* Wallet */}
                    {currentUser ? (
                        <div className="flex items-center gap-3 bg-zinc-900/50 backdrop-blur-md px-6 py-3 rounded-full border border-white/10 shadow-lg">
                            <div className="bg-yellow-500/20 p-2 rounded-full">
                                <Coins className="h-6 w-6 text-yellow-400" />
                            </div>
                            <div className="flex flex-col">
                                <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider">Balance</span>
                                <span className="text-xl font-mono font-bold text-white leading-none">
                                    {userPulps.toLocaleString()} <span className="text-xs text-yellow-400">COINS</span>
                                </span>
                            </div>
                        </div>
                    ) : (
                        <Badge variant="secondary" className="px-4 py-2">Log in to view balance</Badge>
                    )}
                </div>

                {/* Navigation (Tabs) */}
                <MarketplaceNav />
            </div>

            {/* Split Panel Area (Flex Grow) */}
            <div className="flex-1 min-h-0 pt-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">

                    {/* LEFT PANEL: Items (Scrollable) */}
                    <div className="lg:col-span-9 h-full overflow-y-auto pr-2 custom-scrollbar pb-20">
                        {/* Collections Section */}
                        {collections.length > 0 && (
                            <div className="flex flex-col gap-16 mb-16">
                                {collections.map(collection => (
                                    <div key={collection.id} className="space-y-6">
                                        {/* Header / Banner */}
                                        <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-zinc-900 shadow-2xl">
                                            {collection.banner_url ? (
                                                <div className="aspect-[3/1] md:aspect-[4/1] relative">
                                                    <img
                                                        src={collection.banner_url}
                                                        alt={collection.name}
                                                        className="absolute inset-0 w-full h-full object-cover"
                                                    />
                                                </div>
                                            ) : (
                                                <div className="p-8 bg-gradient-to-br from-zinc-800 to-zinc-950">
                                                    <h2 className="text-3xl font-black text-white uppercase tracking-tighter mb-2">
                                                        {collection.name}
                                                    </h2>
                                                    {collection.description && <p className="text-zinc-400">{collection.description}</p>}
                                                </div>
                                            )}
                                        </div>

                                        {/* Items Grid */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                            {collection.items && collection.items.length > 0 ? (
                                                collection.items.map((item: any) => (
                                                    <MarketplaceItemCard
                                                        key={item.id}
                                                        item={item}
                                                        currentUser={currentUser}
                                                        isOwned={ownedItemIds.includes(item.id)}
                                                        canAfford={userPulps >= item.price_pulps}
                                                        ownedItemIds={ownedItemIds}
                                                        isAdmin={isAdminUser}
                                                    />
                                                ))
                                            ) : (
                                                <div className="col-span-full py-8 text-center text-muted-foreground border border-dashed border-white/5 rounded-xl">
                                                    No items in this collection yet.
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Remaining / Individual Items Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 p-2">
                            {filteredItems.length === 0 && collections.length === 0 ? (
                                <div className="col-span-full flex flex-col items-center justify-center py-24 text-muted-foreground border border-dashed border-white/10 rounded-xl bg-zinc-900/20">
                                    <Search className="w-12 h-12 mb-4 opacity-20" />
                                    <p className="text-lg font-medium text-zinc-300">No items match your filters</p>
                                    <p className="text-sm">Try adjusting your color, theme, or type selection.</p>
                                </div>
                            ) : (
                                filteredItems.map(item => (
                                    <MarketplaceItemCard
                                        key={item.id}
                                        item={item}
                                        currentUser={currentUser}
                                        isOwned={ownedItemIds.includes(item.id)}
                                        canAfford={userPulps >= item.price_pulps}
                                        ownedItemIds={ownedItemIds}
                                        isAdmin={isAdminUser}
                                    />
                                ))
                            )}
                        </div>
                    </div>

                    {/* RIGHT PANEL: Filters */}
                    {!isCollectionView && (
                        <div className="lg:col-span-3 h-full">
                            <div className="bg-card backdrop-blur border border-white/5 rounded-xl p-6 shadow-xl">
                                <MarketplaceFilters themes={allThemes} />
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div >
    )
}
