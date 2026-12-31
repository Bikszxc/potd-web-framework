"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Plus, Image as ImageIcon, Frame } from "lucide-react"
import { ManageItemDialog } from "./manage-item-dialog"
import { MarketplaceTheme } from "@/actions/marketplace-admin"

interface AddItemButtonProps {
    themes: MarketplaceTheme[]
}

export function AddItemButton({ themes }: AddItemButtonProps) {
    const [dialogType, setDialogType] = useState<"avatar_border" | "profile_banner" | null>(null)

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Item
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48 bg-zinc-950 border-zinc-800 text-zinc-300">
                    <DropdownMenuItem
                        className="cursor-pointer hover:bg-zinc-900 focus:bg-zinc-900 focus:text-white gap-2"
                        onClick={() => setDialogType("avatar_border")}
                    >
                        <Frame className="h-4 w-4 text-emerald-500" />
                        Avatar Border
                    </DropdownMenuItem>
                    <DropdownMenuItem
                        className="cursor-pointer hover:bg-zinc-900 focus:bg-zinc-900 focus:text-white gap-2"
                        onClick={() => setDialogType("profile_banner")}
                    >
                        <ImageIcon className="h-4 w-4 text-indigo-500" />
                        Profile Banner
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>

            <ManageItemDialog
                open={dialogType !== null}
                onOpenChange={(open) => {
                    if (!open) setDialogType(null)
                }}
                defaultType={dialogType || "avatar_border"}
                trigger={null} // Hidden trigger since we control it
                themes={themes}
            />
        </>
    )
}
