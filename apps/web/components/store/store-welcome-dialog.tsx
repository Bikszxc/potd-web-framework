"use client"

import { formatMoney, siteConfig } from "@/lib/site-config"
import { useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Dialog, DialogContent } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { GamerCard, GamerBadge } from "@/components/ui/gamer-ui"
import {
    ChevronRight,
    ChevronLeft,
    X,
    Info,
    Trophy,
    Gift,
    TrendingUp,
    Globe,
    Zap
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Separator } from "@radix-ui/react-dropdown-menu"

// Example text from the original server. The tiers and rewards here are only words: change them to
// match the milestones you create in Admin > Tebex.
const slidedata = [
    {
        id: "intro",
        title: `Welcome to ${siteConfig.name}`,
        subtitle: "Store Homepage & FAQ",
        content: (
            <div className="space-y-4 text-center">
                <div className="flex justify-center mb-6">
                    <div className="w-24 h-24 rounded-full bg-emerald-500/10 flex items-center justify-center border border-emerald-500/30 shadow-[0_0_30px_rgba(16,185,129,0.2)]">
                        <Globe className="w-12 h-12 text-emerald-400" />
                    </div>
                </div>
                <p className="text-zinc-300 leading-relaxed text-sm">
                    <strong className="text-white">{siteConfig.name}</strong> is a specialized multiplayer community for Project Zomboid. We provide a high-performance, modded PvE survival experience featuring custom backend integration via our website.
                </p>
                <div className="p-4 bg-white/5 rounded-lg border border-white/5 mx-auto max-w-sm">
                    <p className="text-xs text-zinc-400">
                        The products on this store are <span className="text-emerald-400 font-bold">Digital Goods</span> and <span className="text-amber-400 font-bold">Support Tiers</span> that fund our server infrastructure and custom development.
                    </p>
                </div>
            </div>
        )
    },
    {
        id: "milestones",
        title: "How the Milestone System Works",
        subtitle: "Long-term Support & Cumulative Rewards",
        content: (
            <div className="space-y-6">
                <div className="flex justify-center text-amber-500 mb-2">
                    <TrendingUp className="w-16 h-16 opacity-80" />
                </div>

                <div className="space-y-2 text-center max-w-md mx-auto">
                    <p className="text-sm text-zinc-300">
                        We value long-term support. Your contributions are <strong>cumulative</strong>.
                    </p>
                    <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-2 opacity-10">
                            <Zap className="w-20 h-20 text-amber-500" />
                        </div>
                        <h4 className="text-amber-400 font-bold uppercase text-xs tracking-widest mb-2">Example</h4>
                        <p className="text-xs text-zinc-300">
                            If you contribute <strong>{formatMoney(500)} today</strong> and <strong>{formatMoney(500)} next month</strong>, you will automatically be upgraded from <span className="text-white font-bold">Donor</span> to <span className="text-white font-bold">Associate</span> once your total hits <strong>{formatMoney(1000)}</strong>.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-zinc-900/50 p-3 rounded border border-white/5">
                        <div className="font-bold text-white mb-1">Lifetime Titles</div>
                        <div className="text-zinc-500">Permanent community recognition</div>
                    </div>
                    <div className="bg-zinc-900/50 p-3 rounded border border-white/5">
                        <div className="font-bold text-white mb-1">In-Game Perks</div>
                        <div className="text-zinc-500">Seamless integration</div>
                    </div>
                </div>
            </div>
        )
    },
    {
        id: "tiers",
        title: "Contribution Tiers",
        subtitle: "Unlock Rewards as you Support",
        content: (
            <div className="space-y-2 h-[300px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-emerald-500/20 scrollbar-track-transparent">
                {[
                    { name: "Donor", amt: 500, rewards: "Lifetime Title, Website Customization, 3x Silver Lootbox" },
                    { name: "Associate", amt: 1000, rewards: "+1 Banner, 3x Platinum Lootbox, RV Interior Card" },
                    { name: "Caporegime", amt: 2000, rewards: "Animated Banners, 1x Prismatic Lootbox" },
                    { name: "Consigliere", amt: 3000, rewards: "2x Diamond Lootbox, 1x Prismatic Lootbox, ATM Card" },
                    { name: "Underboss", amt: 4000, rewards: "Faction Page Customization, Safehouse Expansion" },
                    { name: "Godfather", amt: 5000, rewards: "Namestyle Customization, RV Interior, Vending Card" },
                    { name: "Allfather", amt: 8000, rewards: "Color Customization, Legendary Weapon Request" },
                ].map((tier, i) => (
                    <div key={i} className="flex items-center gap-4 p-3 rounded-lg bg-white/5 border border-white/5 hover:bg-white/10 transition-colors">
                        <div className="w-24 shrink-0">
                            <div className="font-black text-sm uppercase italic text-emerald-400">{tier.name}</div>
                            <div className="text-xs font-mono text-zinc-500">{formatMoney(tier.amt)}</div>
                        </div>
                        <div className="h-8 w-[1px] bg-white/10" />
                        <div className="text-xs text-zinc-300 leading-tight">
                            {tier.rewards}
                        </div>
                    </div>
                ))}

                <div className="p-3 rounded-lg bg-gradient-to-r from-purple-500/10 to-blue-500/10 border border-purple-500/20 mt-4">
                    <h4 className="font-bold text-purple-400 text-xs uppercase mb-1 flex items-center gap-2">
                        <TrendingUp className="w-3 h-3" /> Post-Allfather Bonus
                    </h4>
                    <p className="text-[10px] text-zinc-300">
                        Every additional <strong>{formatMoney(500)}</strong> after max rank grants:
                        <span className="text-white"> 2 Platinum Lootboxes</span> & <span className="text-white">1 Diamond Lootbox</span>.
                    </p>
                </div>
            </div>
        )
    },
    {
        id: "monthly",
        title: "Monthly & Server-Wide Rewards",
        subtitle: "We believe in rewarding the entire community",
        content: (
            <div className="space-y-6 text-center">
                <div className="flex justify-center mb-4 relative">
                    <div className="absolute inset-0 bg-blue-500 blur-3xl opacity-20" />
                    <Gift className="w-12 h-12 text-blue-400 relative z-10" />
                </div>

                <div className="space-y-4">
                    <GamerCard className="p-4 border-emerald-500/30 bg-emerald-950/20">
                        <h4 className="text-emerald-400 font-bold uppercase text-xs tracking-widest mb-2">Individual Monthly Reward</h4>
                        <p className="text-xs text-zinc-300 leading-relaxed">
                            Making <strong>any contribution</strong> within a calendar month grants you a specific <span className="text-white">"Monthly Bundle"</span> containing lootboxes and unlootable weapons.
                        </p>
                    </GamerCard>

                    <GamerCard className="p-4 border-blue-500/30 bg-blue-950/20">
                        <h4 className="text-blue-400 font-bold uppercase text-xs tracking-widest mb-2">Server-Wide Trigger</h4>
                        <p className="text-xs text-zinc-300 leading-relaxed">
                            Every time a monthly reward is claimed, <strong className="text-white">every player currently online</strong> receives a smaller version of the reward!
                        </p>
                        <div className="flex justify-center gap-2 mt-3">
                            {['Silver', 'Platinum', 'Diamond', 'Prismatic'].map(lb => (
                                <GamerBadge key={lb} variant="neutral" className="text-[9px] bg-black/20 border-white/10 text-zinc-400">
                                    {lb}
                                </GamerBadge>
                            ))}
                        </div>
                    </GamerCard>
                </div>
            </div>
        )
    }
]

interface StoreWelcomeDialogProps {
    isOpen: boolean
    onOpenChange: (open: boolean) => void
}

export function StoreWelcomeDialog({ isOpen, onOpenChange }: StoreWelcomeDialogProps) {
    const [currentSlide, setCurrentSlide] = useState(0)
    const [doNotShowAgain, setDoNotShowAgain] = useState(false)

    const handleClose = () => {
        if (doNotShowAgain) {
            localStorage.setItem('store-welcome-suppressed', 'true')
        }
        onOpenChange(false)
    }

    const nextSlide = () => {
        if (currentSlide < slidedata.length - 1) {
            setCurrentSlide(curr => curr + 1)
        } else {
            handleClose() // Close on finish
        }
    }

    const prevSlide = () => {
        if (currentSlide > 0) {
            setCurrentSlide(curr => curr - 1)
        }
    }

    return (
        <Dialog open={isOpen} onOpenChange={(open) => {
            if (!open) handleClose()
            else onOpenChange(true)
        }}>
            <DialogContent
                className="max-w-2xl bg-[#0b1121]/95 backdrop-blur-3xl border-white/10 p-0 overflow-hidden shadow-2xl"
                showCloseButton={false}
            >
                {/* Header Strip */}
                <div className="h-1 w-full bg-gradient-to-r from-emerald-500 via-amber-500 to-purple-500" />

                {/* Close Button Absolute */}
                <button
                    onClick={handleClose}
                    className="absolute top-4 right-4 p-2 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white transition-colors z-50"
                >
                    <X className="w-5 h-5" />
                </button>

                <div className="flex flex-col h-[550px]">
                    {/* Top Content Area */}
                    <div className="flex-1 relative p-8">
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={currentSlide}
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                transition={{ duration: 0.2 }}
                                className="h-full flex flex-col"
                            >
                                <div className="mb-6 text-center">
                                    <h2 className="text-2xl font-black uppercase italic tracking-tighter text-white mb-2">
                                        {slidedata[currentSlide].title}
                                    </h2>
                                    <div className="inline-block px-3 py-1 rounded-full bg-white/5 border border-white/10">
                                        <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest">
                                            {slidedata[currentSlide].subtitle}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex-1 flex items-center justify-center">
                                    {slidedata[currentSlide].content}
                                </div>
                            </motion.div>
                        </AnimatePresence>
                    </div>

                    {/* Footer Controls */}
                    <div className="bg-black/20 border-t border-white/5">

                        {/* Optional Checkbox Row */}
                        <div className="px-6 pt-3 flex items-center">
                            <div className="flex items-center mx-auto space-x-2">
                                <Checkbox
                                    id="do-not-show"
                                    checked={doNotShowAgain}
                                    onCheckedChange={(checked) => setDoNotShowAgain(checked as boolean)}
                                    className="border-white/20 data-[state=checked]:bg-emerald-500 data-[state=checked]:border-emerald-500"
                                />
                                <Label htmlFor="do-not-show" className="text-xs text-zinc-400 font-medium cursor-pointer select-none">
                                    Don't show this again
                                </Label>
                            </div>
                        </div>

                        <Separator className="my-2" />

                        <div className="p-6 pt-3 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                {slidedata.map((_, idx) => (
                                    <div
                                        key={idx}
                                        className={cn(
                                            "w-2 h-2 rounded-full transition-all duration-300",
                                            idx === currentSlide ? "w-8 bg-emerald-500" : "bg-white/20"
                                        )}
                                    />
                                ))}
                            </div>

                            <div className="flex items-center gap-3">
                                {currentSlide > 0 ? (
                                    <Button
                                        variant="ghost"
                                        onClick={prevSlide}
                                        className="text-zinc-400 hover:text-white"
                                    >
                                        Back
                                    </Button>
                                ) : (
                                    <Button
                                        variant="ghost"
                                        onClick={handleClose}
                                        className="text-zinc-500 hover:text-zinc-300"
                                    >
                                        Skip Intro
                                    </Button>
                                )}

                                <Button
                                    onClick={nextSlide}
                                    className={cn(
                                        "min-w-[120px] font-bold tracking-wider",
                                        currentSlide === slidedata.length - 1
                                            ? "bg-emerald-500 hover:bg-emerald-600 text-white"
                                            : "bg-white text-black hover:bg-zinc-200"
                                    )}
                                >
                                    {currentSlide === slidedata.length - 1 ? (
                                        <span className="flex items-center gap-2">Let's Go <br /><span className="sr-only">Finish</span></span>
                                    ) : (
                                        <span className="flex items-center gap-2">Next <ChevronRight className="w-4 h-4" /></span>
                                    )}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}
