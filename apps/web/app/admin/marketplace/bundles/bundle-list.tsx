
import { MarketplaceItem } from "@/actions/marketplace-admin"
import { Package, Edit, Archive } from "lucide-react"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import Image from "next/image"
import { ManageBundleDialog } from "./manage-bundle-dialog"

interface BundleListProps {
    bundles: MarketplaceItem[]
    banners: MarketplaceItem[]
    borders: MarketplaceItem[]
}

export function BundleList({ bundles, banners, borders }: BundleListProps) {
    if (bundles.length === 0) {
        return (
            <div className="col-span-full py-20 text-center text-muted-foreground border border-dashed border-white/10 rounded-xl bg-white/5">
                <Package className="h-10 w-10 mx-auto mb-4 opacity-20" />
                No bundles found. Create your first bundle above.
            </div>
        )
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {bundles.map((item) => (
                <Card key={item.id} className="bg-zinc-950 border-zinc-800 overflow-hidden flex flex-col">
                    <div className="relative h-48 w-full bg-zinc-900/50 flex items-center justify-center p-4">
                        <div className="absolute inset-0 opacity-[0.05]" style={{ backgroundImage: "url('/grid-pattern.svg')" }}></div>
                        <div className="relative w-full h-full">
                            <Image src={item.asset_url} alt={item.name} fill className="object-cover" />
                        </div>
                        <div className="absolute top-2 right-2">
                            <Badge variant="default" className="bg-indigo-600 hover:bg-indigo-700">
                                {item.price_pulps} Pulps
                            </Badge>
                        </div>
                    </div>

                    <CardHeader className="pb-2">
                        <div className="flex justify-between items-start">
                            <CardTitle className="text-lg truncate">{item.name}</CardTitle>
                        </div>
                        <div className="text-xs text-indigo-400 uppercase tracking-wider font-bold">
                            Bundle
                        </div>
                    </CardHeader>

                    <CardContent className="flex-1 text-sm text-zinc-400">
                        {item.description || "No description."}
                    </CardContent>

                    <CardFooter className="pt-4 border-t border-white/5 gap-2 bg-white/[0.02]">
                        {/* 
                             TODO for Edit: We need to pass the CURRENT contents of the bundle to the dialog.
                             Currently `item` doesn't have contents.
                             We can fetch them in the dialog when it opens using `getBundleContents`.
                             We need to add `itemToEdit={item}` to ManageBundleDialog 
                             and update ManageBundleDialog to fetch contents if editing.
                          */}
                        <ManageBundleDialog
                            availableBanners={banners}
                            availableBorders={borders}
                            bundleToEdit={item}
                        />
                        <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive">
                            <Archive className="h-4 w-4" />
                        </Button>
                    </CardFooter>
                </Card>
            ))}
        </div>
    )
}
