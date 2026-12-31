"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"
import { Plus } from "lucide-react"
import { MarketplaceItem, MarketplaceTheme } from "@/actions/marketplace-admin"
import { AvatarBorderEditor } from "./editors/avatar-border-editor"
import { ProfileBannerEditor } from "./editors/profile-banner-editor"

interface ManageItemDialogProps {
    itemToEdit?: MarketplaceItem
    trigger?: React.ReactNode
    open?: boolean
    onOpenChange?: (open: boolean) => void
    defaultType?: "avatar_border" | "profile_banner"
    themes: MarketplaceTheme[]
}

export function ManageItemDialog({ itemToEdit, trigger, open: controlledOpen, onOpenChange: setControlledOpen, defaultType, themes }: ManageItemDialogProps) {
    const [internalOpen, setInternalOpen] = useState(false)
    const open = controlledOpen !== undefined ? controlledOpen : internalOpen
    const setOpen = setControlledOpen || setInternalOpen

    // Determine type: defaultType (for create) or itemToEdit.type (for edit)
    const type = itemToEdit?.type || defaultType || "avatar_border"
    const isEdit = !!itemToEdit

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            {trigger !== null && (
                <DialogTrigger asChild>
                    {trigger === undefined ? (
                        <Button>
                            <Plus className="mr-2 h-4 w-4" />
                            Add Item
                        </Button>
                    ) : trigger}
                </DialogTrigger>
            )}
            <DialogContent className="sm:max-w-[1400px] h-[95vh] flex flex-col bg-zinc-950 border-zinc-800 text-white p-0 overflow-hidden">
                <DialogHeader className="px-6 py-4 border-b border-white/5 shrink-0 bg-zinc-950 z-10">
                    <DialogTitle>{isEdit ? "Edit Item" : "Create Marketplace Item"}</DialogTitle>
                    <DialogDescription className="hidden">
                        Editor for {type.replace('_', ' ')}
                    </DialogDescription>
                </DialogHeader>

                <div className="flex-1 overflow-hidden p-6 bg-[#09090b]">
                    {type === 'avatar_border' ? (
                        <AvatarBorderEditor
                            itemToEdit={itemToEdit}
                            onClose={() => setOpen(false)}
                            themes={themes}
                        />
                    ) : (
                        <ProfileBannerEditor
                            itemToEdit={itemToEdit}
                            onClose={() => setOpen(false)}
                            themes={themes}
                        />
                    )}
                </div>
            </DialogContent>
        </Dialog>
    )
}
