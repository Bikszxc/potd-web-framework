"use client"

import { formatMoney } from "@/lib/site-config"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Check, Sparkles, CheckCircle2, Trophy, Loader2 } from "lucide-react"
import { GamerCard } from "@/components/ui/gamer-ui"
import { Skeleton } from "@/components/ui/skeleton"
import Confetti from "react-confetti"
import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
// @ts-ignore
import { previewMilestoneAfterPurchase } from "@/app/actions/tebex-actions"
import { Progress } from "@/components/ui/progress"

interface PurchaseSuccessDialogProps {
    isOpen: boolean
    onClose: () => void
    packageName: string
    packageId: number // ID required for server lookup
}

export function PurchaseSuccessDialog({ isOpen, onClose, packageName, packageId }: PurchaseSuccessDialogProps) {
    const [windowSize, setWindowSize] = useState({ width: 0, height: 0 })
    const [isLoading, setIsLoading] = useState(true)
    const [simulationResult, setSimulationResult] = useState<any>(null)

    // Window Resize Handler for Confetti
    useEffect(() => {
        if (typeof window !== 'undefined') {
            setWindowSize({ width: window.innerWidth, height: window.innerHeight })
            const handleResize = () => setWindowSize({ width: window.innerWidth, height: window.innerHeight })
            window.addEventListener('resize', handleResize)
            return () => window.removeEventListener('resize', handleResize)
        }
    }, [])

    // Server-Side Calculation Logic
    useEffect(() => {
        let isMounted = true;

        async function fetchSimulation() {
            if (!isOpen) return;

            setIsLoading(true);
            try {
                // Minimum loading time for UX (1.5s)
                const minLoad = new Promise(resolve => setTimeout(resolve, 1500));

                // Fetch Data
                // @ts-ignore
                const [result, _] = await Promise.all([
                    previewMilestoneAfterPurchase(packageId),
                    minLoad
                ]);

                if (isMounted) {
                    setSimulationResult(result);
                    setIsLoading(false);
                }
            } catch (error) {
                console.error("Failed to simulate purchase:", error);
                if (isMounted) setIsLoading(false);
            }
        }

        fetchSimulation();

        return () => { isMounted = false; }
    }, [isOpen, packageId]);

    // Handling Close - Prevent if loading
    const handleCloseAttempt = (force = false) => {
        if (isLoading && !force) return
        onClose()
    }

    const milestone = simulationResult?.milestone;
    const isUpgrade = simulationResult?.type === 'UPGRADE';
    const newTotal = simulationResult?.newTotal || 0;
    const nextMilestone = simulationResult?.nextMilestone;

    // Progress Amount Calculation
    const progressPercent = nextMilestone
        ? Math.min(100, Math.max(0, (newTotal / nextMilestone.threshold_amount) * 100))
        : 100;

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && handleCloseAttempt()}>
            <DialogContent
                className="max-w-2xl bg-[#0b1121]/95 backdrop-blur-3xl border-emerald-500/20 text-white p-0 overflow-hidden shadow-[0_0_100px_rgba(16,185,129,0.3)] ring-1 ring-white/5 transition-none"
                onInteractOutside={(e) => {
                    if (isLoading) e.preventDefault()
                }}
                onEscapeKeyDown={(e) => {
                    if (isLoading) e.preventDefault()
                }}
            >
                {/* Full Screen Confetti ONLY on Upgrade */}
                {isOpen && !isLoading && isUpgrade && (
                    <div className="fixed inset-0 pointer-events-none z-50">
                        <Confetti
                            width={windowSize.width}
                            height={windowSize.height}
                            recycle={false}
                            numberOfPieces={500}
                            gravity={0.15}
                            colors={['#10B981', '#34D399', '#059669', '#FFD700', '#FFFFFF']}
                        />
                    </div>
                )}

                {/* Header Decoration - Emerald Pulse */}
                <div className="h-1.5 w-full bg-gradient-to-r from-emerald-400 via-white to-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.5)] animate-pulse" />

                <div className="p-8 flex flex-col items-center text-center space-y-6 relative z-10 w-full">
                    <DialogHeader>
                        <DialogDescription className="sr-only">
                            Purchase successful confirmation.
                        </DialogDescription>
                    </DialogHeader>

                    {/* Success Icon Animation */}
                    <div className="relative">
                        <div className={cn("absolute inset-0 bg-emerald-500 blur-2xl opacity-20", isLoading ? "animate-pulse" : "")} />
                        <div className="w-20 h-20 rounded-full bg-emerald-500/10 border border-emerald-500/50 flex items-center justify-center shadow-[0_0_30px_rgba(16,185,129,0.2)] relative z-10">
                            {isLoading ? (
                                <Loader2 className="w-10 h-10 text-emerald-400 animate-spin" strokeWidth={3} />
                            ) : (
                                <Check className="w-10 h-10 text-emerald-400 drop-shadow-[0_0_10px_rgba(16,185,129,0.8)]" strokeWidth={3} />
                            )}
                        </div>
                    </div>

                    <div className="space-y-2">
                        <DialogTitle className="text-2xl font-black uppercase tracking-tighter text-white">
                            {isLoading ? "Processing..." : (isUpgrade ? "Milestone Reached!" : "Purchase Successful!")}
                        </DialogTitle>
                        <p className="text-zinc-400 max-w-[280px] mx-auto text-sm leading-relaxed">
                            <span className="text-white font-bold">{packageName}</span> has been added to your account.
                        </p>
                    </div>

                    {/* Content Section: Loading vs Result */}
                    {isLoading ? (
                        <div className="w-full mt-4 space-y-4">
                            <div className="flex items-center gap-2 justify-center mb-2">
                                <Skeleton className="h-4 w-4 rounded-full bg-emerald-900/50" />
                                <Skeleton className="h-4 w-32 bg-emerald-900/50" />
                                <Skeleton className="h-4 w-4 rounded-full bg-emerald-900/50" />
                            </div>
                            <div className="border border-white/5 rounded-xl bg-white/5 p-4 h-[180px] flex items-center gap-4 animate-pulse">
                                <div className="w-24 h-24 rounded-full bg-white/10 shrink-0" />
                                <div className="flex-1 space-y-3">
                                    <div className="h-6 w-3/4 bg-white/10 rounded" />
                                    <div className="h-4 w-1/2 bg-white/10 rounded" />
                                    <div className="h-10 w-full bg-white/5 rounded mt-2" />
                                </div>
                            </div>
                        </div>
                    ) : (
                        <>
                            {/* UPGRADE STATE: Full Milestone Card */}
                            {isUpgrade && milestone ? (
                                <div className="w-full mt-4 animate-in fade-in zoom-in duration-500 slide-in-from-bottom-4">
                                    <div className="flex items-center gap-2 mb-2 justify-center">
                                        <Sparkles className="w-4 h-4 text-amber-400 fill-amber-400 animate-pulse" />
                                        <span className="text-xs font-bold uppercase tracking-widest text-amber-500">New Rank Unlocked</span>
                                        <Sparkles className="w-4 h-4 text-amber-400 fill-amber-400 animate-pulse" />
                                    </div>

                                    <GamerCard
                                        className="relative border-amber-500/30 overflow-hidden"
                                        allowOverflow
                                    >
                                        <div
                                            className="absolute inset-0 opacity-10 pointer-events-none blur-3xl"
                                            style={{ backgroundColor: milestone.rank_color || '#fed405' }}
                                        />

                                        <div className="flex flex-col sm:flex-row items-start sm:items-center p-6 gap-6">
                                            <div className="w-full sm:w-24 h-24 shrink-0 flex items-center justify-center relative mx-auto sm:mx-0">
                                                {milestone.image_url ? (
                                                    <img
                                                        src={milestone.image_url}
                                                        alt={milestone.name}
                                                        className="w-full h-full object-contain drop-shadow-xl animate-in zoom-in"
                                                        style={{
                                                            filter: `drop-shadow(0 0 10px ${milestone.rank_color}80)`
                                                        }}
                                                    />
                                                ) : (
                                                    <Trophy className="w-12 h-12 text-zinc-600" />
                                                )}
                                            </div>

                                            <div className="flex-1 text-left w-full">
                                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                                                    <h3
                                                        className="text-2xl font-black font-display uppercase italic leading-none"
                                                        style={{ color: milestone.rank_color || 'white' }}
                                                    >
                                                        {milestone.name}
                                                    </h3>
                                                    <div className="bg-emerald-500 text-white rounded-full px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider flex items-center gap-1 self-start sm:self-auto">
                                                        <CheckCircle2 className="w-3 h-3" />
                                                        Active
                                                    </div>
                                                </div>

                                                <div className="text-xs font-mono text-zinc-500 font-bold mb-3 pb-3 border-b border-white/5">
                                                    {formatMoney(newTotal ?? 0)} Total Support
                                                </div>

                                                {/* Perks List for Upgrade */}
                                                {(milestone.perks_list && milestone.perks_list.length > 0) ? (
                                                    <div className="grid grid-cols-1 gap-1">
                                                        {milestone.perks_list.slice(0, 3).map((perk: string, i: number) => (
                                                            <div key={i} className="flex items-center gap-2 text-xs text-zinc-300">
                                                                <div className="w-1 h-1 rounded-full bg-amber-500 shadow-[0_0_5px_rgba(245,158,11,0.5)]" />
                                                                <span>{perk}</span>
                                                            </div>
                                                        ))}
                                                        {milestone.perks_list.length > 3 && (
                                                            <div className="text-[10px] text-zinc-600 italic mt-1 pl-3">
                                                                + {milestone.perks_list.length - 3} more benefits
                                                            </div>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <p className="text-xs text-zinc-600 italic">Enjoy your new rank benefits!</p>
                                                )}
                                            </div>
                                        </div>
                                    </GamerCard>
                                </div>
                            ) : (
                                /* SAME STATE: Progress Bar Card */
                                <div className="w-full mt-4 space-y-4 animate-in fade-in slide-in-from-bottom-2">
                                    <GamerCard className="p-6 bg-zinc-900/50 border-zinc-800">

                                        {/* Current Rank Info */}
                                        <div className="flex items-center justify-between mb-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-lg bg-zinc-800 flex items-center justify-center border border-white/5">
                                                    {milestone?.image_url ? (
                                                        <img src={milestone.image_url} alt="Rank" className="w-8 h-8 object-contain" />
                                                    ) : (
                                                        <Trophy className="w-5 h-5 text-zinc-500" />
                                                    )}
                                                </div>
                                                <div className="text-left">
                                                    <div className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold">Current Rank</div>
                                                    <div className="font-black text-white italic" style={{ color: milestone?.rank_color }}>
                                                        {milestone?.name || 'Supporter'}
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold">Total Support</div>
                                                <div className="font-mono font-bold text-emerald-400">{formatMoney(newTotal ?? 0)}</div>
                                            </div>
                                        </div>

                                        {/* Progress Bar */}
                                        {nextMilestone ? (
                                            <div className="space-y-2">
                                                <div className="flex justify-between text-[10px] font-bold tracking-wider text-zinc-500">
                                                    <span>PROGRESS TO {nextMilestone.name.toUpperCase()}</span>
                                                    <span>{progressPercent.toFixed(0)}%</span>
                                                </div>
                                                <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden relative">
                                                    <div
                                                        className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 rounded-full shadow-[0_0_10px_rgba(16,185,129,0.3)] transition-all duration-1000 ease-out"
                                                        style={{ width: `${progressPercent}%` }}
                                                    />
                                                </div>
                                                <div className="text-right text-[10px] text-zinc-600 font-mono">
                                                    {formatMoney(Math.max(0, nextMilestone.threshold_amount - newTotal))} more to unlock
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="text-center text-xs text-zinc-500 font-bold uppercase tracking-widest mt-2">
                                                Max Rank Achieved
                                            </div>
                                        )}
                                    </GamerCard>
                                </div>
                            )}
                        </>
                    )}

                    <Button
                        onClick={() => handleCloseAttempt()}
                        disabled={isLoading}
                        className={cn(
                            "w-full h-12 font-black uppercase tracking-widest transition-all active:scale-[0.98]",
                            isLoading
                                ? "bg-zinc-800 text-zinc-500 cursor-not-allowed"
                                : "bg-white text-emerald-900 shadow-[0_0_20px_rgba(255,255,255,0.3)] hover:bg-emerald-50 hover:shadow-[0_0_30px_rgba(255,255,255,0.5)]"
                        )}
                    >
                        {isLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                        {isLoading ? "Finalizing..." : "Return to Store"}
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    )
}
