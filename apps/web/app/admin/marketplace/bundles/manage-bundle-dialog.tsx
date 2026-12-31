
"use client"

import { useState, useEffect } from "react"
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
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
import { createBundle, updateBundle, getBundleContents, MarketplaceItem } from "@/actions/marketplace-admin"
import { Loader2, Plus, Edit, ChevronsUpDown, Check } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import Image from "next/image"

interface ManageBundleDialogProps {
    availableBanners: MarketplaceItem[]
    availableBorders: MarketplaceItem[]
    bundleToEdit?: MarketplaceItem
    trigger?: React.ReactNode
    open?: boolean
    onOpenChange?: (open: boolean) => void
}

export function ManageBundleDialog({ availableBanners, availableBorders, bundleToEdit, trigger, open: controlledOpen, onOpenChange: setControlledOpen }: ManageBundleDialogProps) {
    const [internalOpen, setInternalOpen] = useState(false)
    const open = controlledOpen !== undefined ? controlledOpen : internalOpen
    const setOpen = setControlledOpen || setInternalOpen

    const [loading, setLoading] = useState(false)
    const [fetchingContents, setFetchingContents] = useState(false)

    // Form State
    const [name, setName] = useState("")
    const [description, setDescription] = useState("")
    const [price, setPrice] = useState("")
    const [bannerId, setBannerId] = useState("")
    const [borderId, setBorderId] = useState("")

    // Combobox states
    const [bannerOpen, setBannerOpen] = useState(false)
    const [borderOpen, setBorderOpen] = useState(false)

    useEffect(() => {
        if (open) {
            if (bundleToEdit) {
                // Populate basic fields
                setName(bundleToEdit.name)
                setDescription(bundleToEdit.description || "")
                setPrice(bundleToEdit.price_pulps.toString())

                // Fetch contents
                setFetchingContents(true)
                getBundleContents(bundleToEdit.id).then(contents => {
                    if (contents) {
                        contents.forEach((c: any) => {
                            if (c.item?.type === 'profile_banner') setBannerId(c.item_id)
                            if (c.item?.type === 'avatar_border') setBorderId(c.item_id)
                        })
                    }
                    setFetchingContents(false)
                })
            } else {
                // Reset for create mode
                setName("")
                setDescription("")
                setPrice("")
                setBannerId("")
                setBorderId("")
            }
        }
    }, [open, bundleToEdit])

    const handleSave = async () => {
        if (!name || !price || !bannerId || !borderId) {
            toast.error("Please fill in all required fields")
            return
        }

        setLoading(true)
        try {
            // Use Banner's asset URL for the bundle (if creating or if updated? usually yes)
            // If updating, we might want to keep existing asset_url unless banner changed?
            // For simplicity, always enforce bundle asset = banner asset for now.
            const selectedBanner = availableBanners.find(b => b.id === bannerId)
            const assetUrl = selectedBanner?.asset_url

            if (!assetUrl) throw new Error("Selected banner has no asset URL")

            if (bundleToEdit) {
                const result = await updateBundle(
                    bundleToEdit.id,
                    {
                        name,
                        description,
                        price_pulps: parseInt(price),
                        asset_url: assetUrl
                    },
                    bannerId,
                    borderId
                )
                if (result.error) {
                    toast.error(result.error)
                } else {
                    toast.success("Bundle updated successfully")
                    setOpen(false)
                }
            } else {
                const result = await createBundle({
                    name,
                    description,
                    price_pulps: parseInt(price),
                    asset_url: assetUrl
                }, bannerId, borderId)

                if (result.error) {
                    toast.error(result.error)
                } else {
                    toast.success("Bundle created successfully")
                    setOpen(false)
                }
            }
        } catch (error: any) {
            console.error("Error saving bundle:", error)
            toast.error(error.message || "Failed to save bundle")
        } finally {
            setLoading(false)
        }
    }

    const selectedBanner = availableBanners.find(b => b.id === bannerId)
    const selectedBorder = availableBorders.find(b => b.id === borderId)

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {trigger ? (
                    trigger
                ) : bundleToEdit ? (
                    <Button variant="outline" size="sm" className="w-full">
                        <Edit className="h-3 w-3 mr-2" />
                        Edit Bundle
                    </Button>
                ) : (
                    <Button>
                        <Plus className="mr-2 h-4 w-4" />
                        Create Bundle
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px] bg-zinc-950 border-zinc-800 text-white">
                <DialogHeader>
                    <DialogTitle>{bundleToEdit ? "Edit Bundle" : "Create Bundle"}</DialogTitle>
                    <DialogDescription>
                        {bundleToEdit ? "Update bundle details and contents." : "Create a new bundle containing one Profile Banner and one Avatar Border."}
                    </DialogDescription>
                </DialogHeader>

                {fetchingContents ? (
                    <div className="flex items-center justify-center py-8">
                        <Loader2 className="h-8 w-8 animate-spin text-zinc-500" />
                    </div>
                ) : (
                    <div className="grid gap-6 py-4">
                        <div className="grid gap-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="grid gap-2">
                                    <Label htmlFor="name">Name</Label>
                                    <Input id="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Neon Bundle" className="bg-zinc-900 border-zinc-800" />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="price">Price (Pulps)</Label>
                                    <Input id="price" type="number" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="100" className="bg-zinc-900 border-zinc-800" />
                                </div>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="description">Description (Optional)</Label>
                                <Textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Bundle description..." className="bg-zinc-900 border-zinc-800" />
                            </div>

                            <div className="grid gap-2">
                                <Label>Contents (Required)</Label>
                                <div className="grid grid-cols-2 gap-4">

                                    {/* BANNER SELECTOR */}
                                    <div className="space-y-2 flex flex-col">
                                        <Label className="text-xs text-muted-foreground">Profile Banner</Label>
                                        <Popover open={bannerOpen} onOpenChange={setBannerOpen}>
                                            <PopoverTrigger asChild>
                                                <Button
                                                    variant="outline"
                                                    role="combobox"
                                                    aria-expanded={bannerOpen}
                                                    className="w-full justify-between bg-zinc-900 border-zinc-800 hover:bg-zinc-800 hover:text-white"
                                                >
                                                    {selectedBanner ? selectedBanner.name : "Select banner..."}
                                                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                                </Button>
                                            </PopoverTrigger>
                                            <PopoverContent className="w-[280px] p-0 bg-zinc-900 border-zinc-800 text-white">
                                                <Command>
                                                    <CommandInput placeholder="Search banner..." />
                                                    <CommandList>
                                                        <CommandEmpty>No banner found.</CommandEmpty>
                                                        <CommandGroup className="max-h-[200px] overflow-y-auto">
                                                            {availableBanners.map((item) => (
                                                                <CommandItem
                                                                    key={item.id}
                                                                    value={item.name}
                                                                    onSelect={() => {
                                                                        setBannerId(prev => prev === item.id ? "" : item.id)
                                                                        setBannerOpen(false)
                                                                    }}
                                                                    className="text-white hover:bg-zinc-800 aria-selected:bg-zinc-800 cursor-pointer"
                                                                >
                                                                    <Check
                                                                        className={cn(
                                                                            "mr-2 h-4 w-4",
                                                                            bannerId === item.id ? "opacity-100" : "opacity-0"
                                                                        )}
                                                                    />
                                                                    <div className="flex items-center gap-2 overflow-hidden">
                                                                        <div className="w-8 h-4 relative shrink-0 rounded overflow-hidden">
                                                                            <Image src={item.asset_url} fill className="object-cover" alt={item.name} />
                                                                        </div>
                                                                        <span className="truncate">{item.name}</span>
                                                                    </div>
                                                                </CommandItem>
                                                            ))}
                                                        </CommandGroup>
                                                    </CommandList>
                                                </Command>
                                            </PopoverContent>
                                        </Popover>
                                    </div>

                                    {/* BORDER SELECTOR */}
                                    <div className="space-y-2 flex flex-col">
                                        <Label className="text-xs text-muted-foreground">Avatar Border</Label>
                                        <Popover open={borderOpen} onOpenChange={setBorderOpen}>
                                            <PopoverTrigger asChild>
                                                <Button
                                                    variant="outline"
                                                    role="combobox"
                                                    aria-expanded={borderOpen}
                                                    className="w-full justify-between bg-zinc-900 border-zinc-800 hover:bg-zinc-800 hover:text-white"
                                                >
                                                    {selectedBorder ? selectedBorder.name : "Select border..."}
                                                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                                                </Button>
                                            </PopoverTrigger>
                                            <PopoverContent className="w-[280px] p-0 bg-zinc-900 border-zinc-800 text-white">
                                                <Command>
                                                    <CommandInput placeholder="Search border..." />
                                                    <CommandList>
                                                        <CommandEmpty>No border found.</CommandEmpty>
                                                        <CommandGroup className="max-h-[200px] overflow-y-auto">
                                                            {availableBorders.map((item) => (
                                                                <CommandItem
                                                                    key={item.id}
                                                                    value={item.name}
                                                                    onSelect={() => {
                                                                        setBorderId(prev => prev === item.id ? "" : item.id)
                                                                        setBorderOpen(false)
                                                                    }}
                                                                    className="text-white hover:bg-zinc-800 aria-selected:bg-zinc-800 cursor-pointer"
                                                                >
                                                                    <Check
                                                                        className={cn(
                                                                            "mr-2 h-4 w-4",
                                                                            borderId === item.id ? "opacity-100" : "opacity-0"
                                                                        )}
                                                                    />
                                                                    <div className="flex items-center gap-2 overflow-hidden">
                                                                        <div className="w-6 h-6 relative shrink-0 rounded overflow-hidden">
                                                                            <Image src={item.asset_url} fill className="object-cover" alt={item.name} />
                                                                        </div>
                                                                        <span className="truncate">{item.name}</span>
                                                                    </div>
                                                                </CommandItem>
                                                            ))}
                                                        </CommandGroup>
                                                    </CommandList>
                                                </Command>
                                            </PopoverContent>
                                        </Popover>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                <div className="flex justify-end gap-2">
                    <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
                    <Button onClick={handleSave} disabled={loading || fetchingContents}>
                        {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        {bundleToEdit ? "Save Changes" : "Create Bundle"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}
