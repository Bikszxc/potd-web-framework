import { getAdminMarketplaceItems, getCollections, getThemes } from "@/actions/marketplace-admin"
import { AddItemButton } from "./add-item-button"
import { ItemsList } from "./items-list"
import { ShoppingBag } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { BundleList } from "./bundles/bundle-list"
import { CollectionList } from "./collections/collection-list"
import { AddBundleButton } from "./bundles/add-bundle-button"
import { AddCollectionButton } from "./collections/add-collection-button"

export default async function AdminMarketplacePage() {
    // Fetch all data
    const allItems = await getAdminMarketplaceItems()
    const collections = await getCollections()
    const themes = await getThemes()

    // Filter items types
    const items = allItems.filter(i => i.type !== 'bundle')
    const bundles = allItems.filter(i => i.type === 'bundle')

    return (
        <div className="p-8 space-y-8">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-2">
                        <ShoppingBag className="h-8 w-8 text-primary" />
                        Marketplace Inventory
                    </h1>
                    <p className="text-muted-foreground mt-2">
                        Manage buyable items, bundles, and collections.
                    </p>
                </div>
            </div>

            <Tabs defaultValue="items" className="space-y-6">
                <div className="flex items-center justify-between">
                    <TabsList>
                        <TabsTrigger value="items">Items</TabsTrigger>
                        <TabsTrigger value="bundles">Bundles</TabsTrigger>
                        <TabsTrigger value="collections">Collections</TabsTrigger>
                    </TabsList>

                    {/* Dynamic Action Button based on Tab? 
                        Tabs don't expose state to server component easily without query params.
                        For simplicity, we render All buttons and hide via CSS or just render them inside TabsContent?
                        Rendering inside TabsContent is cleaner for "Add Button" location.
                    */}
                </div>

                <TabsContent value="items" className="space-y-6">
                    <div className="flex justify-end">
                        <AddItemButton themes={themes} />
                    </div>
                    <ItemsList items={items} themes={themes} />
                </TabsContent>

                <TabsContent value="bundles" className="space-y-6">
                    <div className="flex justify-end">
                        <AddBundleButton
                            banners={allItems.filter(i => i.type === 'profile_banner')}
                            borders={allItems.filter(i => i.type === 'avatar_border')}
                        />
                    </div>
                    <BundleList
                        bundles={bundles}
                        banners={allItems.filter(i => i.type === 'profile_banner')}
                        borders={allItems.filter(i => i.type === 'avatar_border')}
                    />
                </TabsContent>

                <TabsContent value="collections" className="space-y-6">
                    <div className="flex justify-end">
                        <AddCollectionButton allItems={allItems} />
                    </div>
                    <CollectionList collections={collections} allItems={allItems} />
                </TabsContent>
            </Tabs>
        </div>
    )
}
