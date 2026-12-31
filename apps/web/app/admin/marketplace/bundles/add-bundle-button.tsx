
"use client"

import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import { ManageBundleDialog } from "./manage-bundle-dialog"
import { MarketplaceItem } from "@/actions/marketplace-admin"

interface AddBundleButtonProps {
    banners: MarketplaceItem[]
    borders: MarketplaceItem[]
}

export function AddBundleButton({ banners, borders }: AddBundleButtonProps) {
    return (
        <ManageBundleDialog
            availableBanners={banners}
            availableBorders={borders}
            trigger={
                <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Bundle
                </Button>
            }
        />
    )
}
