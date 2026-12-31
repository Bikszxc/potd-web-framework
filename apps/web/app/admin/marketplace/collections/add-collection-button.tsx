
"use client"

import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"
import { ManageCollectionDialog } from "./manage-collection-dialog"
import { MarketplaceItem } from "@/actions/marketplace-admin"

interface AddCollectionButtonProps {
    allItems: MarketplaceItem[]
}

export function AddCollectionButton({ allItems }: AddCollectionButtonProps) {
    return (
        <ManageCollectionDialog
            allItems={allItems}
            trigger={
                <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Collection
                </Button>
            }
        />
    )
}
