
import { MarketplaceItem, MarketplaceTheme } from "@/actions/marketplace-admin"
import { ManageItemDialog } from "./manage-item-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Archive, Edit, Package } from "lucide-react"
import Image from "next/image"

interface ItemsListProps {
    items: MarketplaceItem[]
    themes: MarketplaceTheme[]
}

export function ItemsList({ items, themes }: ItemsListProps) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {items.length === 0 ? (
                <div className="col-span-full py-20 text-center text-muted-foreground border border-dashed border-white/10 rounded-xl bg-white/5">
                    <Package className="h-10 w-10 mx-auto mb-4 opacity-20" />
                    No items found. Create your first item above.
                </div>
            ) : (
                items.map((item) => (
                    <Card key={item.id} className="bg-zinc-950 border-zinc-800 overflow-hidden flex flex-col">
                        <div className="relative h-48 w-full bg-zinc-900/50 flex items-center justify-center p-4">
                            {/* Grid BG */}
                            <div className="absolute inset-0 opacity-[0.05]" style={{ backgroundImage: "url('/grid-pattern.svg')" }}></div>

                            {item.type === 'avatar_border' ? (
                                <div className="relative w-32 h-32">
                                    <Image src={item.asset_url} alt={item.name} fill className="object-contain" />
                                </div>
                            ) : (
                                <div className="relative w-full h-full">
                                    <Image src={item.asset_url} alt={item.name} fill className="object-cover" />
                                </div>
                            )}

                            <div className="absolute top-2 right-2 flex flex-col gap-1">
                                <Badge variant={item.is_premium ? "default" : "secondary"}>
                                    {item.price_pulps} Pulps
                                </Badge>
                                {item.metadata?.effect && item.metadata.effect !== 'static' && (
                                    <Badge variant="outline" className="bg-indigo-500/10 border-indigo-500/50 text-indigo-400">
                                        ✨ {item.metadata.effect}
                                    </Badge>
                                )}
                            </div>
                        </div>

                        <CardHeader className="pb-2">
                            <div className="flex justify-between items-start">
                                <CardTitle className="text-lg truncate">{item.name}</CardTitle>
                            </div>
                            <div className="text-xs text-muted-foreground uppercase tracking-wider font-bold">
                                {item.type.replace('_', ' ')}
                            </div>
                        </CardHeader>

                        <CardContent className="flex-1 text-sm text-zinc-400 overflow-hidden line-clamp-3">
                            {item.description || "No description."}
                        </CardContent>

                        <CardFooter className="pt-4 border-t border-white/5 gap-2 bg-white/[0.02] mt-auto shrink-0">
                            <ManageItemDialog
                                itemToEdit={item}
                                themes={themes}
                                trigger={
                                    <Button variant="outline" size="sm" className="flex-1">
                                        <Edit className="h-3 w-3 mr-2" />
                                        Edit
                                    </Button>
                                }
                            />
                            {/* TODO: Add logic to wire up Archive action */}
                            <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive">
                                <Archive className="h-4 w-4" />
                            </Button>
                        </CardFooter>
                    </Card>
                ))
            )}
        </div>
    )
}
