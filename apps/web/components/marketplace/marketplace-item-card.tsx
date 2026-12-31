"use client"

import { siteConfig } from "@/lib/site-config"
import { useState } from "react"
import { MarketplaceItem } from "@/actions/marketplace-admin"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Coins, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
// @ts-ignore
import { motion, AnimatePresence } from "framer-motion"
import { purchaseItem } from "@/actions/marketplace-purchase"
import { toast } from "sonner"
import { ProfileAvatar } from "@/components/profile/profile-avatar"
import { UserCardPanel } from "@/components/profile/user-hover-card"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"

interface MarketplaceItemCardProps {
    item: MarketplaceItem & { bundle_items?: MarketplaceItem[] }
    currentUser: any
    isOwned: boolean
    canAfford: boolean
    ownedItemIds: string[]
    isAdmin?: boolean
}

export function MarketplaceItemCard({ item, currentUser, isOwned, canAfford, ownedItemIds, isAdmin = false }: MarketplaceItemCardProps) {
    // --- State for Dialogs ---
    const [isLoading, setIsLoading] = useState(false)
    const [isHovered, setIsHovered] = useState(false)
    const [showConfirmDialog, setShowConfirmDialog] = useState(false)
    const [showSuccessDialog, setShowSuccessDialog] = useState(false)

    // --- Bundle Partial Ownership Logic ---
    const ownedBundleItems = item.type === 'bundle' && item.bundle_items
        ? item.bundle_items.filter(i => ownedItemIds.includes(i.id))
        : []

    const missingBundleItems = item.type === 'bundle' && item.bundle_items
        ? item.bundle_items.filter(i => !ownedItemIds.includes(i.id))
        : []

    const isPartiallyOwned = ownedBundleItems.length > 0 && missingBundleItems.length > 0
    const ownedItemTypes = ownedBundleItems.map(i => i.type.replace('_', ' ')).join(' & ')

    const handleScrollToMissing = (e: React.MouseEvent) => {
        e.preventDefault()
        e.stopPropagation()

        if (missingBundleItems.length > 0) {
            const targetId = `purchase-card-${missingBundleItems[0].id}`
            const element = document.getElementById(targetId)

            if (element) {
                element.scrollIntoView({ behavior: 'smooth', block: 'center' })
                // Add highlight effect
                element.classList.add('ring-4', 'ring-primary', 'scale-105', 'rounded-2xl')
                setTimeout(() => {
                    element.classList.remove('ring-4', 'ring-primary', 'scale-105', 'rounded-2xl')
                }, 2000)
            } else {
                toast.error("Item not found on page")
            }
        }
    }

    // --- Actions ---

    const onPurchaseClick = (e: React.MouseEvent) => {
        e.preventDefault()
        e.stopPropagation()
        if (isLoading || isOwned || !canAfford) return
        setShowConfirmDialog(true)
    }

    const handleConfirmPurchase = async () => {
        setIsLoading(true)
        setShowConfirmDialog(false) // Close confirm immediately or keep open? standard is close or loading state.

        // Let's keep a "Processing" toast or state if we close it. 
        // Or better, use a loading state in the dialog?
        // User requested: "opens a summary dialog with a confirm purchase. then on sucess, show a dialog with a success message"

        try {
            const result = await purchaseItem(item.id)
            if (result.success) {
                // Success!
                // 1. Confetti
                import("canvas-confetti").then((confetti) => {
                    confetti.default({
                        particleCount: 100,
                        spread: 70,
                        origin: { y: 0.6 },
                        colors: ['#FFD700', '#FFA500', '#FF4500'] // Gold/Orange theme
                    })
                })

                // 2. Show Success Dialog
                setShowSuccessDialog(true)
            } else {
                toast.error(result.error || "Failed to purchase item")
            }
        } catch (error) {
            toast.error("Something went wrong")
        } finally {
            setIsLoading(false)
        }
    }

    // --- Preview Renderers ---

    const renderBorderPreview = (targetItem: any = item, sizeClass = "h-32 w-32") => {
        const showAnimation = isHovered && !!currentUser

        return (
            <div className="flex items-center justify-center p-6 h-full w-full">
                <ProfileAvatar
                    src={showAnimation ? currentUser.avatar_url : "/potdlogo_skeleton.png"}
                    border={{
                        asset_url: targetItem.asset_url,
                        metadata: targetItem.metadata
                    }}
                    fallback="?"
                    className={cn(sizeClass, "ring-0 transition-all duration-500")}
                    animateOnHover={true} // Enable switching logic
                    externalHover={showAnimation} // Control switching via hover
                />
            </div>
        )
    }

    const renderBannerPreview = (targetItem: any = item, scale = 1) => {
        const showInfo = isHovered && !!currentUser

        // CONSTANT AUTHOR DATA - Let UserCardPanel handle the loading visual state
        const author = {
            name: currentUser?.display_name || currentUser?.username || "Survivor",
            username: currentUser?.username || "username",
            faction: currentUser?.faction,
            avatarUrl: currentUser?.avatar_url || "/potdlogo_skeleton.png", // Pass real URL if available
            fallback: "?",
            banner: {
                asset_url: targetItem.asset_url,
                metadata: targetItem.metadata
            },
            equippedBorder: null
        }

        const stats = showInfo ? {
            bio: currentUser.bio || "Ready to survive.",
            kills: { zombies: 1234, bandits: 56, survivors: 12 }
        } : null

        return (
            <div className={cn("flex items-center justify-center h-full w-full pointer-events-none transition-all duration-500", !showInfo ? "opacity-80" : "opacity-100")}>
                <div style={{ zoom: scale }}>
                    <UserCardPanel
                        author={author}
                        stats={stats}
                        loading={!showInfo} // This triggers the fade transition
                        disableNavigation={true}
                        className="backdrop-blur-none"
                    />
                </div>
            </div>
        )
    }

    const renderBundlePreview = () => {
        const borderItem = item.bundle_items?.find((i: any) => i.type === 'avatar_border')
        const bannerItem = item.bundle_items?.find((i: any) => i.type === 'profile_banner')

        if (borderItem && bannerItem) {
            return (
                <div className="relative h-full w-full flex items-center justify-center">
                    <div className="absolute right-12 inset-x-0 h-full flex items-center justify-center transition-all duration-500 group-hover:opacity-100 scale-95 rotate-[-10deg]">
                        {renderBannerPreview(bannerItem, 0.55)}
                    </div>
                    <div className="absolute z-10 rotate-12 left-48">
                        {renderBorderPreview(borderItem, "h-20 w-20")}
                    </div>
                </div>
            )
        }
        return (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground p-6">
                <span className="text-xs">Bundle</span>
            </div>
        )
    }

    return (
        <>
            <motion.div
                id={`purchase-card-${item.id}`} // Assign ID for scrolling
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }} // Restored reasonable duration
                onHoverStart={() => setIsHovered(true)}
                onHoverEnd={() => setIsHovered(false)}
                className="h-full transition-all duration-300"
            >
                <Card className="h-[250px] bg-card border-border overflow-hidden flex flex-col group relative rounded-2xl shadow-sm ring-1 ring-white/5 hover:ring-primary/50 transition-all duration-300">

                    {/* PREVIEW AREA (Full absolute background) - Seamless */}
                    <div className="absolute inset-0 bottom-10 overflow-visible group-hover:translate-y-[-5px] transition-transform duration-300 z-0">
                        {item.type === 'avatar_border' && renderBorderPreview()}
                        {item.type === 'profile_banner' && renderBannerPreview(item, 0.62)}
                        {item.type === 'bundle' && renderBundlePreview()}
                    </div>

                    {/* MINIMAL FOOTER - Absolute positioning to force bottom alignment */}
                    <div className="absolute bottom-0 left-0 right-0 px-5 pb-2 pt-12 z-20 bg-gradient-to-t from-card via-card/90 to-transparent pointer-events-none">
                        <div className="space-y-1 pointer-events-auto">
                            <h3 className="font-bold text-card-foreground text-lg sm:text-lg leading-tight truncate drop-shadow-sm flex items-center gap-2">
                                {item.name}
                            </h3>

                            {/* Price / Action Container */}
                            <div className="relative h-8 overflow-visible">
                                <AnimatePresence mode="wait">
                                    {!isHovered && !isOwned && !isLoading ? (
                                        <motion.div
                                            key="price"
                                            initial={{ y: -20, opacity: 0 }}
                                            animate={{ y: 0, opacity: 1 }}
                                            exit={{ y: -20, opacity: 0 }}
                                            transition={{ duration: 0.2 }}
                                            className="flex items-center gap-2 text-muted-foreground font-mono font-bold"
                                        >
                                            {isPartiallyOwned ? (
                                                <span className="text-[10px] bg-green-500/20 text-green-400 px-2 py-0.5 rounded-full border border-green-500/30 font-mono uppercase tracking-tight">
                                                    Owns {ownedItemTypes}
                                                </span>
                                            ) : (
                                                <div className="flex items-center">
                                                    <Coins className="w-4 h-4 mr-1.5 text-yellow-500" />
                                                    <span>{item.price_pulps.toLocaleString()}</span>
                                                </div>
                                            )}
                                        </motion.div>
                                    ) : (
                                        <motion.div
                                            key="action"
                                            initial={{ y: 10, opacity: 0 }}
                                            animate={{ y: 0, opacity: 1 }}
                                            exit={{ y: 10, opacity: 0 }}
                                            transition={{ duration: 0.15 }}
                                            className="absolute inset-0"
                                        >
                                            {isOwned ? (
                                                <div className="flex items-center text-green-500 font-bold text-sm">
                                                    Already Owned
                                                </div>
                                            ) : isPartiallyOwned ? (
                                                <Button
                                                    onClick={handleScrollToMissing}
                                                    size="sm"
                                                    variant="secondary"
                                                    className="w-full h-8 font-bold text-xs shadow-md border border-primary/20 text-primary hover:bg-primary/10"
                                                >
                                                    View Missing Item
                                                </Button>
                                            ) : (currentUser?.rank_threshold || 0) < siteConfig.donorThreshold && !isAdmin ? (
                                                <div className="flex items-center text-muted-foreground font-bold text-xs uppercase tracking-wider">
                                                    Donor Exclusive
                                                </div>
                                            ) : (
                                                <Button
                                                    onClick={onPurchaseClick}
                                                    disabled={!canAfford || isLoading}
                                                    size="sm"
                                                    variant={canAfford ? "default" : "destructive"}
                                                    className={cn(
                                                        "w-full h-8 font-bold text-xs shadow-md transition-all",
                                                        !canAfford && "opacity-90"
                                                    )}
                                                >
                                                    {isLoading ? (
                                                        <Loader2 className="w-3 h-3 animate-spin mr-2" />
                                                    ) : (
                                                        canAfford
                                                            ? `Buy for ${item.price_pulps.toLocaleString()} Coins`
                                                            : "Insufficient Funds"
                                                    )}
                                                </Button>
                                            )}
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        </div>
                    </div>
                </Card>
            </motion.div>

            {/* CONFIRMATION DIALOG */}
            <Dialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader className="border-b border-border pb-4">
                        <DialogTitle className="text-xl">Order Summary</DialogTitle>
                        <DialogDescription>
                            Please review your purchase details below.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="py-4 space-y-6">
                        {/* Item Details Row */}
                        <div className="flex items-start gap-4">
                            <div className="relative h-20 w-20 flex-none rounded-md overflow-visible flex items-center justify-center">
                                {item.type === 'avatar_border' && renderBorderPreview(item, "h-full w-full scale-200")}
                                {item.type === 'profile_banner' && (
                                    <div className="scale-50 origin-center rotate-5">
                                        {renderBannerPreview(item, 0.5)}
                                    </div>
                                )}
                                {item.type === 'bundle' && (
                                    <div className="relative w-full h-full flex items-center justify-center overflow-visible">
                                        {/* Mini Bundle Preview */}
                                        {(() => {
                                            const banner = item.bundle_items?.find((i: any) => i.type === 'profile_banner')
                                            const border = item.bundle_items?.find((i: any) => i.type === 'avatar_border')
                                            if (banner && border) {
                                                return (
                                                    <>
                                                        <div className="absolute inset-x-0 h-full flex items-center justify-center scale-50 opacity-80 right-5 rotate-[-10deg]">
                                                            {renderBannerPreview(banner, 0.4)}
                                                        </div>
                                                        <div className="absolute z-10 scale-70 left-5 rotate-[10deg]">
                                                            {renderBorderPreview(border, "h-12 w-12")}
                                                        </div>
                                                    </>
                                                )
                                            }
                                            return <span className="text-xs text-muted-foreground">Bundle</span>
                                        })()}
                                    </div>
                                )}
                            </div>
                            <div className="flex-1 space-y-1">
                                <h4 className="font-bold text-foreground text-lg">{item.name}</h4>
                                <p className="text-sm text-muted-foreground capitalize">{item.type.replace('_', ' ')}</p>
                            </div>
                            <div className="flex items-center font-mono font-bold text-foreground">
                                <Coins className="w-4 h-4 mr-1.5 text-yellow-500" />
                                {item.price_pulps.toLocaleString()}
                            </div>
                        </div>

                        <div className="border-t border-dashed border-border" />

                        {/* Financials */}
                        <div className="space-y-3 font-mono text-sm">
                            <div className="flex justify-between text-muted-foreground">
                                <span>Subtotal</span>
                                <span>{item.price_pulps.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between items-center text-foreground text-base font-bold">
                                <span>Total</span>
                                <div className="flex items-center">
                                    <Coins className="w-4 h-4 mr-1.5 text-yellow-500" />
                                    {item.price_pulps.toLocaleString()}
                                </div>
                            </div>
                        </div>

                        {/* Balance Calculation */}
                        <div className="bg-muted/50 rounded-lg p-3 space-y-2 text-xs font-mono">
                            <div className="flex justify-between text-muted-foreground">
                                <span>Current Balance</span>
                                <span>{(currentUser?.pulps ?? 0).toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between text-emerald-500 font-bold border-t border-border pt-2">
                                <span>Balance After Purchase</span>
                                <span>{((currentUser?.pulps ?? 0) - item.price_pulps).toLocaleString()}</span>
                            </div>
                        </div>
                    </div>

                    <DialogFooter className="sm:justify-between flex-row items-center gap-2 pt-2 border-t border-border">
                        <Button variant="ghost" onClick={() => setShowConfirmDialog(false)}>
                            Cancel
                        </Button>
                        <Button onClick={handleConfirmPurchase} disabled={isLoading}>
                            {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Confirm Pay
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* SUCCESS DIALOG */}
            <Dialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
                <DialogContent className="sm:max-w-md text-center">
                    <DialogHeader>
                        <DialogTitle className="text-center text-2xl">Purchase Successful!</DialogTitle>
                    </DialogHeader>
                    <div className="py-6 flex flex-col items-center animate-in zoom-in duration-300">
                        <div className="h-32 w-32 relative mb-6">
                            {item.type === 'avatar_border' && renderBorderPreview(item, "h-full w-full scale-140 translate-y-[-10px]")}
                            {item.type === 'profile_banner' && (
                                <div className="absolute inset-0 flex items-center justify-center">
                                    {renderBannerPreview(item, 0.8)}
                                </div>
                            )}
                            {item.type === 'bundle' && (
                                <div className="relative w-full h-full flex items-center justify-center overflow-visible">
                                    {/* Mini Bundle Preview */}
                                    {(() => {
                                        const banner = item.bundle_items?.find((i: any) => i.type === 'profile_banner')
                                        const border = item.bundle_items?.find((i: any) => i.type === 'avatar_border')
                                        if (banner && border) {
                                            return (
                                                <>
                                                    <div className="absolute inset-x-0 h-full flex items-center justify-center scale-100 opacity-80 right-10 rotate-[-10deg]">
                                                        {renderBannerPreview(banner, 0.4)}
                                                    </div>
                                                    <div className="absolute z-10 left-15 rotate-[10deg]">
                                                        {renderBorderPreview(border, "h-16 w-16")}
                                                    </div>
                                                </>
                                            )
                                        }
                                        return <span className="text-xs text-muted-foreground">Bundle</span>
                                    })()}
                                </div>
                            )}
                        </div>
                        <DialogDescription className="text-center text-base">
                            You have successfully purchased <strong>{item.name}</strong>. <br />
                            It has been added to your inventory.
                        </DialogDescription>
                    </div>
                    <DialogFooter className="sm:justify-center">
                        <Button onClick={() => setShowSuccessDialog(false)} className="w-full sm:w-auto min-w-[150px]">
                            Awesome!
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    )
}
