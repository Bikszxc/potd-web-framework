
import { MarketplaceCollection, MarketplaceItem } from "@/actions/marketplace-admin"
import { Layers, Edit, Eye, EyeOff } from "lucide-react"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import Image from "next/image"
import { ManageCollectionDialog } from "./manage-collection-dialog"

interface CollectionListProps {
    collections: MarketplaceCollection[]
    allItems: MarketplaceItem[] // Needed for Edit Dialog to pick items from
}

export function CollectionList({ collections, allItems }: CollectionListProps) {
    if (collections.length === 0) {
        return (
            <div className="col-span-full py-20 text-center text-muted-foreground border border-dashed border-white/10 rounded-xl bg-white/5">
                <Layers className="h-10 w-10 mx-auto mb-4 opacity-20" />
                No collections found. Create your first collection above.
            </div>
        )
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {collections.map((collection) => (
                <Card key={collection.id} className="bg-zinc-950 border-zinc-800 overflow-hidden flex flex-col">
                    <div className="relative h-40 w-full bg-zinc-900/50 flex items-center justify-center">
                        <div className="absolute inset-0 opacity-[0.05]" style={{ backgroundImage: "url('/grid-pattern.svg')" }}></div>
                        {collection.banner_url ? (
                            <Image src={collection.banner_url} alt={collection.name} fill className="object-cover opacity-80" />
                        ) : (
                            <div className="flex flex-col items-center gap-2 text-muted-foreground">
                                <Layers className="h-8 w-8 opacity-50" />
                                <span className="text-xs">No Banner</span>
                            </div>
                        )}
                        <div className="absolute top-2 right-2">
                            {collection.is_visible ? (
                                <Badge variant="outline" className="bg-green-500/10 border-green-500/50 text-green-400 gap-1">
                                    <Eye className="h-3 w-3" /> Visible
                                </Badge>
                            ) : (
                                <Badge variant="outline" className="bg-yellow-500/10 border-yellow-500/50 text-yellow-400 gap-1">
                                    <EyeOff className="h-3 w-3" /> Hidden
                                </Badge>
                            )}
                        </div>
                    </div>

                    <CardHeader className="pb-2">
                        <CardTitle className="text-xl">{collection.name}</CardTitle>
                    </CardHeader>

                    <CardContent className="flex-1 text-sm text-zinc-400">
                        {collection.description || "No description."}
                        <div className="mt-4 text-xs text-muted-foreground">
                            {/* We could show item count if we joined in the query, but we selected * from collections. 
                                Ideally we should use a count or join query. 
                                For now, assume we don't know count unless fetched with items.
                            */}
                        </div>
                    </CardContent>

                    <CardFooter className="pt-4 border-t border-white/5 gap-2 bg-white/[0.02]">
                        <ManageCollectionDialog
                            collectionToEdit={collection}
                            allItems={allItems}
                        />
                    </CardFooter>
                </Card>
            ))}
        </div>
    )
}
