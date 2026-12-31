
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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from "@/components/ui/command"
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from "@/components/ui/popover"
import { upsertCollection, MarketplaceItem, MarketplaceCollection } from "@/actions/marketplace-admin"
import { createClient } from "@/utils/supabase/client"
import { Loader2, Plus, Upload, X, Check, ChevronsUpDown, Edit } from "lucide-react"
import { toast } from "sonner"
import Image from "next/image"
import { cn } from "@/lib/utils"

interface ManageCollectionDialogProps {
    allItems: MarketplaceItem[]
    trigger?: React.ReactNode
    open?: boolean
    onOpenChange?: (open: boolean) => void
    collectionToEdit?: MarketplaceCollection
}

export function ManageCollectionDialog({ allItems, trigger, open: controlledOpen, onOpenChange: setControlledOpen, collectionToEdit }: ManageCollectionDialogProps) {
    const [internalOpen, setInternalOpen] = useState(false)
    const open = controlledOpen !== undefined ? controlledOpen : internalOpen
    const setOpen = setControlledOpen || setInternalOpen

    const [loading, setLoading] = useState(false)
    const [name, setName] = useState(collectionToEdit?.name || "")
    const [description, setDescription] = useState(collectionToEdit?.description || "")
    const [isVisible, setIsVisible] = useState(collectionToEdit?.is_visible || false)

    // Items state
    // For edit, we'd need to fetch or have passed the existing items. 
    // MVP: assume clean state for create. For edit, we might need to load them.
    // Let's rely on passed collectionToEdit having items if possible, or TODO fetching.
    // For now, simple list.
    const [selectedItemIds, setSelectedItemIds] = useState<string[]>((collectionToEdit?.items as any[])?.map(i => i.item_id) || [])

    const [imageFile, setImageFile] = useState<File | null>(null)
    const [imagePreview, setImagePreview] = useState<string | null>(collectionToEdit?.banner_url || null)

    const [comboboxOpen, setComboboxOpen] = useState(false)

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (file) {
            setImageFile(file)
            setImagePreview(URL.createObjectURL(file))
        }
    }

    const handleSave = async () => {
        if (!name) {
            toast.error("Name is required")
            return
        }

        setLoading(true)
        try {
            let bannerUrl = imagePreview

            // Upload Image if new file
            if (imageFile) {
                const supabase = createClient()
                const fileExt = imageFile.name.split('.').pop()
                const fileName = `collection-${Date.now()}.${fileExt}`
                const { error: uploadError } = await supabase.storage
                    .from('decorations')
                    .upload(fileName, imageFile)

                if (uploadError) throw uploadError

                const { data: { publicUrl } } = supabase.storage
                    .from('decorations')
                    .getPublicUrl(fileName)

                bannerUrl = publicUrl
            }

            const result = await upsertCollection({
                id: collectionToEdit?.id,
                name,
                description,
                banner_url: bannerUrl || undefined,
                is_visible: isVisible
            }, selectedItemIds)

            if (result.error) {
                toast.error(result.error)
            } else {
                toast.success(collectionToEdit ? "Collection updated" : "Collection created")
                setOpen(false)
                if (!collectionToEdit) {
                    setName("")
                    setDescription("")
                    setSelectedItemIds([])
                    setImageFile(null)
                    setImagePreview(null)
                    setIsVisible(false)
                }
            }
        } catch (error: any) {
            console.error("Error saving collection:", error)
            toast.error(error.message || "Failed to save collection")
        } finally {
            setLoading(false)
        }
    }

    const toggleItem = (itemId: string) => {
        setSelectedItemIds(prev => {
            if (prev.includes(itemId)) {
                return prev.filter(id => id !== itemId)
            } else {
                return [...prev, itemId]
            }
        })
    }

    const selectedItems = selectedItemIds.map(id => allItems.find(i => i.id === id)).filter(Boolean) as MarketplaceItem[]

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            {trigger !== null && (
                <DialogTrigger asChild>
                    {trigger ? (
                        trigger
                    ) : collectionToEdit ? (
                        <Button variant="outline" size="sm" className="w-full">
                            <Edit className="h-3 w-3 mr-2" />
                            Edit Collection
                        </Button>
                    ) : (
                        <Button>
                            <Plus className="mr-2 h-4 w-4" />
                            Create Collection
                        </Button>
                    )}
                </DialogTrigger>
            )}
            <DialogContent className="sm:max-w-[700px] bg-zinc-950 border-zinc-800 text-white max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>{collectionToEdit ? "Edit Collection" : "Create Collection"}</DialogTitle>
                    <DialogDescription>
                        Group items and bundles into a named collection.
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-6 py-4">
                    <div className="grid gap-4">
                        <div className="grid gap-2">
                            <Label>Collection Banner</Label>
                            <div className="flex items-center gap-4">
                                <div className="relative h-24 w-full bg-zinc-900 rounded-md border border-zinc-800 overflow-hidden flex items-center justify-center">
                                    {imagePreview ? (
                                        <Image src={imagePreview} alt="Preview" fill className="object-cover" />
                                    ) : (
                                        <Upload className="h-6 w-6 text-zinc-600" />
                                    )}
                                </div>
                            </div>
                            <Input
                                id="image"
                                type="file"
                                accept="image/*"
                                onChange={handleFileChange}
                                className="bg-zinc-900 border-zinc-800"
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="name">Name</Label>
                            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Summer Sale 2024" className="bg-zinc-900 border-zinc-800" />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="description">Description</Label>
                            <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Collection description..." className="bg-zinc-900 border-zinc-800" />
                        </div>

                        <div className="flex items-center space-x-2">
                            <Checkbox id="visible" checked={isVisible} onCheckedChange={(c: any) => setIsVisible(!!c)} className="border-zinc-700 data-[state=checked]:bg-indigo-600" />
                            <Label htmlFor="visible" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                                Visible to Users
                            </Label>
                        </div>

                        <div className="grid gap-2">
                            <Label>Collection Items ({selectedItemIds.length})</Label>

                            {/* Add Item Combobox */}
                            <Popover open={comboboxOpen} onOpenChange={setComboboxOpen}>
                                <PopoverTrigger asChild>
                                    <Button variant="outline" role="combobox" aria-expanded={comboboxOpen} className="justify-between w-full bg-zinc-900 border-zinc-800 hover:bg-zinc-800 hover:text-white">
                                        Select items...
                                        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-[400px] p-0 bg-zinc-900 border-zinc-800 text-white">
                                    <Command>
                                        <CommandInput placeholder="Search items..." />
                                        <CommandList>
                                            <CommandEmpty>No item found.</CommandEmpty>
                                            <CommandGroup>
                                                {allItems.map((item) => (
                                                    <CommandItem
                                                        key={item.id}
                                                        value={item.name}
                                                        onSelect={() => {
                                                            toggleItem(item.id)
                                                            // Keep open to select multiple
                                                        }}
                                                        className="data-[selected=true]:bg-zinc-800 text-white"
                                                    >
                                                        <Check
                                                            className={cn(
                                                                "mr-2 h-4 w-4",
                                                                selectedItemIds.includes(item.id) ? "opacity-100" : "opacity-0"
                                                            )}
                                                        />
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-6 h-6 relative bg-black/20 rounded overflow-hidden">
                                                                <Image src={item.asset_url} fill className="object-cover" alt={item.name} />
                                                            </div>
                                                            <div className="flex flex-col">
                                                                <span>{item.name}</span>
                                                                <span className="text-xs text-muted-foreground">{item.type}</span>
                                                            </div>
                                                        </div>
                                                    </CommandItem>
                                                ))}
                                            </CommandGroup>
                                        </CommandList>
                                    </Command>
                                </PopoverContent>
                            </Popover>

                            {/* Selected Items List */}
                            <div className="space-y-2 mt-2">
                                {selectedItems.map((item) => (
                                    <div key={item.id} className="flex items-center justify-between p-2 rounded-md bg-zinc-900 border border-zinc-800">
                                        <div className="flex items-center gap-3">
                                            <div className="relative h-8 w-8 rounded overflow-hidden">
                                                <Image src={item.asset_url} alt={item.name} fill className="object-cover" />
                                            </div>
                                            <div className="flex flex-col leading-tight">
                                                <span className="text-sm font-medium">{item.name}</span>
                                                <span className="text-xs text-muted-foreground">{item.type}</span>
                                            </div>
                                        </div>
                                        <Button variant="ghost" size="sm" onClick={() => toggleItem(item.id)}>
                                            <X className="h-4 w-4" />
                                        </Button>
                                    </div>
                                ))}
                                {selectedItems.length === 0 && (
                                    <div className="text-center py-4 text-sm text-muted-foreground bg-zinc-900/50 rounded-md border border-zinc-800/50 border-dashed">
                                        No items selected.
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button onClick={handleSave} disabled={loading}>
                        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {collectionToEdit ? "Update" : "Create"} Collection
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}
