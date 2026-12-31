"use client"

import { useState, useEffect, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Loader2, Camera, Sparkles, Image as ImageIcon, ChevronRight, ChevronLeft, Check, Trash2, Shield, X, AlertCircle, ShoppingBag, Lock } from "lucide-react"
import { createClient } from "@/utils/supabase/client"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { DecorationRenderer } from "@/components/profile/decoration-renderer"
import { MarketplaceItem } from "@/actions/marketplace-admin"
import { ImageUploadDialog } from "@/components/profile/image-upload-dialog"
import Image from "next/image"
import { ProfileAvatar } from "@/components/profile/profile-avatar"
import { UserCardPanel } from "@/components/profile/user-hover-card"
import { cn } from "@/lib/utils"

interface ProfileCustomizationDialogProps {
    isOpen: boolean
    onClose: () => void
    profile: any
    stats: any
    isAdmin?: boolean
    defaultTab?: string
}

export function ProfileCustomizationDialog({ isOpen, onClose, profile, stats, isAdmin = false, defaultTab = "frames" }: ProfileCustomizationDialogProps) {
    const [view, setView] = useState<'main' | 'border_selector' | 'banner_selector'>('main')
    const [inventory, setInventory] = useState<MarketplaceItem[]>([])
    const [loading, setLoading] = useState(true)
    const [equipping, setEquipping] = useState(false)
    const [isTransitioning, setIsTransitioning] = useState(false) // Fake loading state

    // Sub-dialog states for uploads
    const [showAvatarUpload, setShowAvatarUpload] = useState(false)
    const [showCoverUpload, setShowCoverUpload] = useState(false)

    const supabase = createClient()
    const router = useRouter()

    const isLocked = !stats?.rank && !isAdmin

    useEffect(() => {
        if (isOpen && profile?.id) {
            fetchInventory()
            setView('main') // Reset view on open
        }
    }, [isOpen, profile])

    const fetchInventory = async () => {
        setLoading(true)
        const { data, error } = await supabase
            .from('user_inventory')
            .select(`
                item_id,
                marketplace_items (*)
            `)
            .eq('user_id', profile.id)

        if (error) {
            toast.error("Failed to load inventory")
        } else {
            // Flatten list
            const items = data.map((d: any) => d.marketplace_items)
            setInventory(items)
        }
        setLoading(false)
    }

    const handleEquip = async (item: MarketplaceItem) => {
        setEquipping(true)
        const { data, error } = await supabase.rpc('equip_item', { item_uuid: item.id })

        if (error) {
            toast.error("Failed to equip item")
        } else {
            const res = data as any
            if (res.success) {
                toast.success("Item equipped")
                router.refresh()
                setView('main') // Go back to main after equip
            } else {
                toast.error(res.message)
            }
        }
        setEquipping(false)
    }

    const handleUnequip = async (slotType: 'avatar_border' | 'profile_banner') => {
        setEquipping(true)
        const { data, error } = await supabase.rpc('unequip_item', { slot_type: slotType })
        if (error) {
            toast.error("Failed to unequip")
        } else {
            toast.success("Unequipped")
            router.refresh()
            // Stay on main view or return to it?
            // If called from Selector, we should probably go back or just update state?
            // Usually unequip happens in Main View or Selector. Let's assume Main View for now or Selector 'None'.
        }
        setEquipping(false)
    }

    const borders = inventory.filter(i => i.type === 'avatar_border')
    const banners = inventory.filter(i => i.type === 'profile_banner')

    // Transform stats for UserCardPanel compatibility (flatten structure)
    const transformedStats = useMemo(() => {
        if (!stats) return null
        return {
            ...stats,
            characterName: stats.character?.name || stats.username || "Survivor",
            // Ensure kills exist or valid fallback
            kills: stats.kills || { zombies: 0, bandits: 0, survivors: 0 },
            bio: profile.bio || "No bio set."
        }
    }, [stats])

    const handleViewSwitch = (newView: 'main' | 'border_selector' | 'banner_selector') => {
        setIsTransitioning(true)
        setTimeout(() => {
            setView(newView)
            setIsTransitioning(false)
        }, 700)
    }

    return (
        <Dialog open={isOpen} onOpenChange={(o) => {
            if (!o) {
                onClose()
                setView('main')
            }
        }}>
            <DialogContent className="max-w-[100vw] w-full h-[100dvh] sm:h-auto sm:max-w-[900px] bg-background sm:border sm:border-border text-foreground p-0 overflow-hidden flex flex-col sm:min-h-[600px] border-none rounded-none sm:rounded-lg">
                <AnimatePresence mode="wait">
                    {isTransitioning ? (
                        <motion.div
                            key="loader"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex-1 flex flex-col items-center justify-center space-y-4"
                        >
                            <Loader2 className="h-10 w-10 animate-spin text-primary" />
                        </motion.div>
                    ) : view === 'main' ? (
                        <motion.div
                            key="main"
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            transition={{ duration: 0.2 }}
                            className="flex flex-col-reverse md:flex-row flex-1 overflow-hidden"
                        >
                            {/* LEFT: Controls (Scrollable) */}
                            <div className="flex-1 overflow-y-auto p-4 md:p-8 space-y-6 md:space-y-8">
                                <DialogHeader className="px-0 pb-2">
                                    <DialogTitle className="text-xl">Customize Profile</DialogTitle>
                                    <DialogDescription>Manage your appearance and equipped items.</DialogDescription>
                                </DialogHeader>

                                {/* SECTION: AVATAR */}
                                <div className="space-y-3 pb-6 border-b border-border/50">
                                    <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Avatar</h3>
                                    <div className="flex items-center justify-between gap-4">
                                        <div className="space-y-1">
                                            <div className="text-sm font-medium">Profile Picture</div>
                                            <p className="text-xs text-muted-foreground">Supported formats: JPG, PNG, GIF. Max 5MB.</p>
                                        </div>
                                        <Button variant="secondary" size="sm" onClick={() => setShowAvatarUpload(true)}>
                                            <Camera className="mr-2 h-3.5 w-3.5" />
                                            Change Avatar
                                        </Button>
                                    </div>
                                </div>

                                {/* SECTION: COVER */}
                                <div className="space-y-3 pb-6 border-b border-border/50">
                                    <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Cover Image</h3>
                                    <div className="flex items-center justify-between gap-4">
                                        <div className="space-y-1">
                                            <div className="text-sm font-medium">Custom Header</div>
                                            <p className="text-xs text-muted-foreground">Displayed if no banner equipped.</p>
                                        </div>
                                        <Button variant="secondary" size="sm" onClick={() => setShowCoverUpload(true)}>
                                            <Camera className="mr-2 h-3.5 w-3.5" />
                                            Change Cover
                                        </Button>
                                    </div>
                                </div>

                                {/* SECTION: AVATAR BORDER */}
                                <div className="space-y-3 pb-6 border-b border-border/50">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Avatar Border</h3>
                                        {isLocked && <div className="flex items-center text-xs font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20"><Lock className="w-3 h-3 mr-1" /> DONOR ONLY</div>}
                                    </div>
                                    <div className={cn("space-y-4", isLocked && "opacity-60")}>
                                        <div>
                                            <h4 className="font-semibold text-lg">
                                                {(profile.equipped_border as any)?.name || profile.equipped_border?.metadata?.name || "Default Frame"}
                                            </h4>
                                            <p className="text-xs text-muted-foreground">
                                                {profile.equipped_border ? "You have a border equipped." : "No border equipped."}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {isLocked ? (
                                                <Button disabled variant="secondary" className="w-[180px]">
                                                    <Lock className="mr-2 h-4 w-4" />
                                                    Locked
                                                </Button>
                                            ) : (
                                                <>
                                                    <Button onClick={() => handleViewSwitch('border_selector')}>
                                                        Select / Change Border
                                                    </Button>
                                                    {profile.equipped_border && (
                                                        <Button
                                                            className="text-red-400 hover:text-red-300 bg-stone-900 hover:bg-red-950/30"
                                                            onClick={() => handleUnequip('avatar_border')}
                                                        >
                                                            Remove Border
                                                        </Button>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                {/* SECTION: PROFILE BANNER */}
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Profile Banner</h3>
                                        {isLocked && <div className="flex items-center text-xs font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20"><Lock className="w-3 h-3 mr-1" /> DONOR ONLY</div>}
                                    </div>
                                    <div className={cn("space-y-4", isLocked && "opacity-60")}>
                                        <div>
                                            <h4 className="font-semibold">
                                                {(profile.equipped_banner as any)?.name || profile.equipped_banner?.metadata?.name || "Standard Cover"}
                                            </h4>
                                            <p className="text-xs text-muted-foreground">
                                                {profile.equipped_banner ? "You have a banner equipped." : "Using default/uploaded cover."}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {isLocked ? (
                                                <Button disabled variant="secondary" className="w-[180px]">
                                                    <Lock className="mr-2 h-4 w-4" />
                                                    Locked
                                                </Button>
                                            ) : (
                                                <>
                                                    <Button onClick={() => handleViewSwitch('banner_selector')}>
                                                        Select / Change Banner
                                                    </Button>
                                                    {profile.equipped_banner && (
                                                        <Button
                                                            className="text-red-400 hover:text-red-300 bg-stone-900 hover:bg-red-950/30"
                                                            onClick={() => handleUnequip('profile_banner')}
                                                        >
                                                            Remove Banner
                                                        </Button>
                                                    )}
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* RIGHT: Live Preview */}
                            <div className="w-full md:w-[400px] h-[250px] md:h-auto bg-secondary/10 border-b md:border-b-0 md:border-l border-border/50 flex flex-col items-center justify-center p-4 md:p-8 relative shrink-0 overflow-hidden">
                                <div className="absolute inset-0 opacity-[0.05]" style={{ backgroundImage: "url('/grid-pattern.svg')" }}></div>
                                <div className="relative z-10 flex flex-col items-center gap-6">
                                    <div className="scale-100 md:scale-110 absolute md:relative -top-25 origin-center pointer-events-none select-none shadow-2xl">
                                        <div className="block md:hidden absolute bottom-20 left-0 w-full h-[130px] bg-gradient-to-b from-transparent to-black/70 z-20"></div>
                                        <UserCardPanel
                                            author={{
                                                name: (profile as any)?.characterName || profile.username || "User",
                                                username: profile.username || "User",
                                                fallback: "U",
                                                avatarUrl: profile.avatar_url,
                                                banner: profile.equipped_banner,
                                                equippedBorder: profile.equipped_border,
                                                faction: (profile as any)?.factionTag,
                                                rank: stats?.rank
                                            }}
                                            stats={transformedStats}
                                            disableNavigation={true}
                                        />
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    ) : (
                        // SELECTOR VIEW (Sub-Dialog)
                        <motion.div
                            key="selector"
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            transition={{ duration: 0.2 }}
                            className="flex-1 flex flex-col overflow-hidden"
                        >
                            <SelectorView
                                type={view === 'border_selector' ? 'avatar_border' : 'profile_banner'}
                                items={view === 'border_selector' ? borders : banners}
                                currentDetails={{
                                    avatarUrl: profile.avatar_url,
                                    username: profile.username,
                                    equippedBorder: profile.equipped_border, // For context in banner preview
                                    equippedBanner: profile.equipped_banner, // For context in border preview? No, border doesn't care.
                                    rank: stats?.rank, // Pass rank for preview
                                    profile // Pass full profile just in case
                                }}
                                currentStats={transformedStats}
                                onBack={() => handleViewSwitch('main')}
                                onEquip={handleEquip}
                                equipping={equipping}
                            />
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Upload Dialogs */}
                <ImageUploadDialog
                    isOpen={showAvatarUpload}
                    onClose={() => setShowAvatarUpload(false)}
                    onUploadSuccess={() => setShowAvatarUpload(false)}
                    aspect={1}
                    bucketName="avatars"
                    userId={profile?.id}
                    title="Update Profile Picture"
                />
                <ImageUploadDialog
                    isOpen={showCoverUpload}
                    onClose={() => setShowCoverUpload(false)}
                    onUploadSuccess={() => setShowCoverUpload(false)}
                    aspect={3.5}
                    bucketName="covers"
                    userId={profile?.id}
                    title="Update Cover Photo"
                />
            </DialogContent>
        </Dialog >
    )
}

// --- SUB COMPONENTS ---

interface SelectorViewProps {
    type: 'avatar_border' | 'profile_banner'
    items: MarketplaceItem[]
    currentDetails: any
    currentStats: any
    onBack: () => void
    onEquip: (item: MarketplaceItem) => void
    equipping: boolean
}

function SelectorView({ type, items, currentDetails, currentStats, onBack, onEquip, equipping }: SelectorViewProps) {
    // Current equipped ID based on type
    const equippedId = type === 'avatar_border'
        ? currentDetails.profile?.equipped_border_id
        : currentDetails.profile?.equipped_banner_id

    // Selected item for preview (default to equipped or null)
    // Actually default to null means "show current"? Or "show nothing"?
    // Let's default to the *currently equipped item object* if it exists in list.
    const initialItem = items.find(i => i.id === equippedId) || null
    const [selectedItem, setSelectedItem] = useState<MarketplaceItem | null>(initialItem)

    // Derived Preview Props
    // If selectedItem is null, show "None"? Or show "Current" (which is null)?
    // If we select "None", effectively removing. But "Remove" is in Main View.
    // So "selectedItem === null" implies "default/none".

    return (
        <div className="flex flex-col w-full h-full sm:min-h-[600px]">
            <div className="flex items-center gap-2 p-3 sm:p-4 border-b border-border/50 shrink-0 bg-background/95 backdrop-blur z-20">
                <Button variant="ghost" size="icon" onClick={onBack} className="mr-2">
                    <ChevronLeft className="h-5 w-5" />
                </Button>
                <div>
                    <h3 className="font-semibold text-lg flex items-center gap-2">
                        {type === 'avatar_border' ? 'Select Border' : 'Select Banner'}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                        {items.length} items owned
                    </p>
                </div>

            </div>

            <div className="flex-1 flex flex-col-reverse md:flex-row overflow-hidden">
                {/* LEFT: Grid */}
                <div className="w-full md:w-[60%] flex-1 border-t md:border-t-0 md:border-r border-border/50 p-4 overflow-y-auto bg-secondary/10">
                    {items.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
                            <p>No items found.</p>
                        </div>
                    ) : (
                        <div className={`grid gap-4 ${type === 'avatar_border' ? 'grid-cols-4' : 'grid-cols-2'}`}>
                            {items.map(item => {
                                const isSelected = selectedItem?.id === item.id
                                const isEquipped = equippedId === item.id

                                return (
                                    <div
                                        key={item.id}
                                        onClick={() => setSelectedItem(item)}
                                        className={cn(
                                            "relative cursor-pointer transition-all border-2 rounded-xl overflow-hidden group",
                                            type === 'avatar_border' ? "aspect-square p-2" : "aspect-[3/1]",
                                            isSelected ? "border-primary bg-primary/5 ring-2 ring-primary/20" : "border-border/50 bg-card hover:border-border",
                                            isEquipped && !isSelected && "border-green-500/50"
                                        )}
                                    >
                                        {isEquipped && (
                                            <div className="absolute top-1 right-1 z-20 bg-green-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded shadow">
                                                EQP
                                            </div>
                                        )}
                                        {type === 'avatar_border' ? (
                                            <DecorationRenderer
                                                src={item.asset_url}
                                                metadata={item.metadata}
                                                className="w-full h-full relative z-10"
                                            />
                                        ) : (
                                            <DecorationRenderer
                                                src={item.asset_url}
                                                metadata={item.metadata}
                                                className="w-full h-full object-cover object-right"
                                            />
                                        )}
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>

                {/* RIGHT: Preview Panel */}
                <div className="w-full md:w-[40%] shrink-0 flex flex-col bg-background">
                    <div className="flex-1 flex items-center justify-center p-4 md:p-8 relative overflow-hidden min-h-[180px] md:min-h-0">
                        {/* Background Grid */}
                        <div className="absolute inset-0 opacity-[0.05]" style={{ backgroundImage: "url('/grid-pattern.svg')" }}></div>

                        {type === 'avatar_border' ? (
                            <div className="relative h-48 w-48 scale-70">
                                <ProfileAvatar
                                    src={currentDetails.avatarUrl}
                                    fallback={currentDetails.username?.[0]}
                                    border={selectedItem ? { asset_url: selectedItem.asset_url, metadata: selectedItem.metadata } : null}
                                    className="h-full w-full"
                                    animateOnHover={true}
                                    externalHover={true} // Force animation
                                />
                            </div>
                        ) : (
                            <div className="scale-100 mx-auto origin-center pointer-events-none w-full max-w-sm mr-5">
                                <UserCardPanel
                                    author={{
                                        name: "Preview Name",
                                        username: currentDetails.username || "@user",
                                        fallback: "U",
                                        avatarUrl: currentDetails.avatarUrl,
                                        banner: selectedItem ? { asset_url: selectedItem.asset_url, metadata: selectedItem.metadata } : null,
                                        equippedBorder: currentDetails.equippedBorder, // Show border in banner preview too
                                        rank: currentDetails.rank
                                    }}
                                    stats={currentStats || {
                                        bio: "This is how your banner looks on hover.",
                                        characterName: "Preview Character"
                                    }}
                                    disableNavigation={true}
                                />
                            </div>
                        )}
                    </div>

                    {/* Item Info Footer */}
                    <div className="hidden md:block p-6 border-t border-border/50 bg-secondary/5">
                        {selectedItem ? (
                            <div>
                                <h4 className="font-bold text-foreground text-lg">{selectedItem.name || selectedItem.metadata?.name || "Unnamed Item"}</h4>
                                <div className="flex gap-2 mt-2">
                                    {selectedItem.metadata?.rarity && (
                                        <div className="text-xs uppercase tracking-wider font-bold text-indigo-400 bg-indigo-500/10 px-2 py-1 rounded">
                                            {selectedItem.metadata.rarity}
                                        </div>
                                    )}
                                    <div className="text-xs uppercase tracking-wider font-bold text-zinc-500 bg-zinc-800 px-2 py-1 rounded">
                                        ID: {selectedItem.id.slice(0, 8)}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="text-muted-foreground italic">Select an item to preview</div>
                        )}
                    </div>
                    {/* Actions Footer */}
                    <div className="p-3 md:p-6 md:pt-0 bg-secondary/5 flex justify-end gap-2 border-t md:border-t-0 border-border/50 shadow-[0_-10px_10px_-10px_rgba(0,0,0,0.5)] md:shadow-none relative z-10">
                        <Button variant="ghost" onClick={onBack} className="hidden sm:inline-flex">Cancel</Button>
                        <Button
                            onClick={() => selectedItem ? onEquip(selectedItem) : undefined}
                            disabled={!selectedItem || selectedItem.id === equippedId || equipping}
                        >
                            {equipping ? (
                                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            ) : (
                                <Check className="h-4 w-4 mr-2" />
                            )}
                            Equip
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    )
}

function EmptyState({ msg }: { msg: string }) {
    return (
        <div className="h-full flex flex-col items-center justify-center text-zinc-500 py-12">
            <ShoppingBag className="h-8 w-8 opacity-20 mb-2" /> // Oops shopping bag is not imported
            <p className="text-sm">{msg}</p>
            <Button variant="link" className="text-primary" onClick={() => window.location.href = '/marketplace'}>
                Visit Marketplace
            </Button>
        </div>
    )
}
