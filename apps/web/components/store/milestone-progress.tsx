'use client';
import { siteConfig } from "@/lib/site-config"
import { motion, AnimatePresence } from "framer-motion";
import { Progress } from "@/components/ui/progress";
import { Trophy, Star, ChevronRight, Lock } from "lucide-react";
import { GamerBadge, GamerCard, GamerHeader } from "@/components/ui/gamer-ui";
import { useEffect, useState, useRef } from "react";
import { createClient } from "@/utils/supabase/client";
import { toast } from "sonner";
import { MilestoneCelebration } from "./milestone-celebration";
interface MilestoneLevel {
    id: number;
    name: string;
    threshold_amount: number;
    image_url?: string;
    rank_color?: string;
}
interface MilestoneProgressProps {
    totalSpend: number;
    levels: MilestoneLevel[];
    currency?: string;
    username?: string; // Needed for filtering realtime events
}
export function MilestoneProgress({ totalSpend: initialSpend, levels, currency = siteConfig.currency, username }: MilestoneProgressProps) {
    const [totalSpend, setTotalSpend] = useState(initialSpend);
    const [celebrationLevel, setCelebrationLevel] = useState<MilestoneLevel | null>(null);
    const supabase = createClient();
    // Sort levels once
    const sortedLevels = [...levels].sort((a, b) => a.threshold_amount - b.threshold_amount);
    // Initial Sync and LocalStorage Check
    useEffect(() => {
        setTotalSpend(initialSpend);
        // Check for missed milestones on load (e.g. bought manually)
        checkAndTriggerCelebration(initialSpend);
    }, [initialSpend]);
    const checkAndTriggerCelebration = (spend: number) => {
        if (!levels.length) return;
        // Find highest achieved level
        const achieved = [...sortedLevels].reverse().find(l => spend >= l.threshold_amount);
        if (achieved) {
            const lastSeenThreshold = localStorage.getItem('last_milestone_threshold');
            const lastThreshold = lastSeenThreshold ? parseFloat(lastSeenThreshold) : -1;
            if (achieved.threshold_amount > lastThreshold) {
                // New milestone reached!
                setCelebrationLevel(achieved);
                localStorage.setItem('last_milestone_id', achieved.id.toString());
                localStorage.setItem('last_milestone_threshold', achieved.threshold_amount.toString());
            }
        }
    };
    // Realtime Listener
    useEffect(() => {
        if (!username) return;
        const channel = supabase
            .channel('milestone-realtime')
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'tebex_purchases',
                    filter: `username=eq.${username}`
                },
                (payload) => {
                    const newAmount = Number(payload.new.price_paid) || 0;
                    setTotalSpend(prev => {
                        const updated = prev + newAmount;
                        checkAndTriggerCelebration(updated);
                        return updated;
                    });
                    toast.success(`Purchase detected! Added ${newAmount} ${currency} to your progress.`);
                }
            )
            .subscribe((status) => {
                // Subscription active
            });
        return () => {
            supabase.removeChannel(channel);
        };
    }, [supabase, username, currency]);
    if (!levels || levels.length === 0) return null;
    // Find current rank (highest threshold passed)
    const currentRank = sortedLevels.slice().reverse().find(l => totalSpend >= l.threshold_amount);
    // Find next rank (first threshold not yet passed)
    const nextRank = sortedLevels.find(l => totalSpend < l.threshold_amount);
    // Calculate progress to next rank
    // If at Max Rank (!nextRank), we default to showing the Current Rank (Max) details
    // This ensures consistency if we are in "Celebration Mode" but at Max Rank.
    const displayRank = nextRank || currentRank;
    let progress = 100;
    let nextRankName = "Max Rank";
    let nextRankImage = null;
    let nextRankThreshold = 0;
    let remaining = 0;
    if (displayRank) {
        nextRankName = displayRank.name;
        nextRankImage = displayRank.image_url;
        nextRankThreshold = displayRank.threshold_amount;
        if (nextRank) {
            // Normal progress to next rank
            progress = (totalSpend / nextRank.threshold_amount) * 100;
            remaining = nextRank.threshold_amount - totalSpend;
        } else {
            // Already at Max Rank
            progress = 100;
            remaining = 0;
        }
    }

    // Clamp progress
    progress = Math.min(Math.max(progress, 0), 100);
    // We only show the "Small Max Rank" card if:
    // 1. We are actually at Max Rank (!nextRank)
    // 2. AND we are NOT currently celebrating (!celebrationLevel)
    // If we ARE celebrating, we want to keep the "Large Progress" layout to prevent a layout jump.
    const showSmallMaxRankCard = !nextRank && !celebrationLevel;
    return (
        <motion.div layout className="relative overflow-hidden">
            <AnimatePresence mode="wait" initial={false}>
                {showSmallMaxRankCard ? (
                    <motion.div
                        key="max-rank"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.3 }}
                    >
                        <div className="relative group overflow-hidden rounded-xl border border-amber-500/30 shadow-lg shadow-amber-500/10">
                            <div className="absolute inset-0 bg-gradient-to-br from-amber-500/10 to-transparent z-0" />
                            <div className="relative z-10 p-6 text-center space-y-2">
                                <div className="inline-flex p-3 rounded-full bg-amber-500/20 mb-2 ring-1 ring-amber-500/40">
                                    <Trophy className="w-8 h-8 text-amber-400" />
                                </div>
                                <h3 className="text-xl font-black font-display text-white uppercase tracking-tight">Max Rank Reached</h3>
                                <p className="text-sm text-zinc-400">You have unlocked all milestone rewards!</p>
                            </div>
                        </div>
                    </motion.div>
                ) : (
                    <motion.div
                        key="progress-view"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="space-y-3"
                    >
                        <div className="flex items-center gap-3 mb-6">
                            <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
                                <Star className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="font-bold text-white leading-none">
                                    {!nextRank ? "Milestone Reached!" : "Milestone Tracker"}
                                </h3>
                                <p className="text-[10px] text-amber-500/80 uppercase tracking-widest mt-1 font-bold">
                                    {!nextRank ? "You have achieved the maximum rank!" : "Tracks your progress"}
                                </p>
                            </div>
                        </div>
                        <div className="space-y-4">
                            {/* Image Section */}
                            {nextRankImage ? (
                                <div className="relative w-full flex justify-center pt-0 pb-6 overflow-visible transition-all duration-500 group">
                                    <img
                                        src={nextRankImage}
                                        alt={nextRankName}
                                        className="w-full h-auto object-contain transition-transform duration-500 group-hover:scale-110 relative z-10"
                                        style={{
                                            filter: `drop-shadow(0 0 5px ${displayRank?.rank_color || '#fed405'}60) drop-shadow(0 0 10px ${displayRank?.rank_color || '#fed405'}20)`,
                                        }}
                                    />
                                    <div className="absolute bottom-14 left-0 right-0 flex justify-center pointer-events-none z-20 overflow-visible">
                                        <h3
                                            className="text-xl italic font-black font-display uppercase tracking-tight drop-shadow-[0_2px_4px_rgba(0,0,0,1)] group-hover:scale-110 group-hover:translate-y-[9px] transition-transform duration-500 will-change-transform"
                                            style={{ color: displayRank?.rank_color || '#fed405' }}
                                        >
                                            {nextRankName}
                                        </h3>
                                    </div>
                                </div>
                            ) : (
                                <div className="w-full aspect-square bg-white/5 rounded-lg flex items-center justify-center border border-white/10 border-dashed">
                                    <Lock className="w-12 h-12 text-zinc-600" />
                                </div>
                            )}
                            {/* Stats Section - Integrated */}
                            <div className="space-y-3 pt-2 border-t border-white/5">
                                <div className="space-y-1.5">
                                    <div className="flex justify-between items-end text-xs font-bold uppercase tracking-wider">
                                        <span className="text-zinc-500">Progress</span>
                                        <span className="text-emerald-400">{Math.floor(progress)}%</span>
                                    </div>
                                    <div className="relative h-2 bg-black/40 rounded-full overflow-hidden border border-white/5">
                                        <div
                                            className="absolute top-0 left-0 h-full transition-all duration-500 ease-out"
                                            style={{
                                                width: `${progress}%`,
                                                backgroundColor: displayRank?.rank_color || '#fed405'
                                            }}
                                        />
                                    </div>
                                </div>
                                <div className="flex justify-between items-center text-xs pt-1">
                                    <span className="text-zinc-500 uppercase tracking-wide font-bold">Remaining</span>
                                    <span className="font-mono font-bold text-white">
                                        {currency} <span className="text-amber-500">{remaining.toLocaleString()}</span>
                                    </span>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
            {celebrationLevel && (
                <MilestoneCelebration
                    isOpen={!!celebrationLevel}
                    onClose={() => setCelebrationLevel(null)}
                    levelName={celebrationLevel.name}
                    levelImage={celebrationLevel.image_url}
                />
            )}
        </motion.div>
    );
}