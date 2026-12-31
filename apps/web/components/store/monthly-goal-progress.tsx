"use client"

import { formatMoney } from "@/lib/site-config"
import { motion } from "framer-motion"
import { Progress } from "@/components/ui/progress"
import { GamerCard, GamerBadge } from "@/components/ui/gamer-ui"
import { Trophy, Gift, Target } from "lucide-react"

interface MonthlyGoalProgressProps {
    currentAmount: number
    targetAmount: number
}

export function MonthlyGoalProgress({ currentAmount, targetAmount }: MonthlyGoalProgressProps) {
    const percentage = Math.min((currentAmount / targetAmount) * 100, 100);
    const isGoalReached = currentAmount >= targetAmount;

    return (
        <GamerCard className="p-6">
            <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-amber-500/10 text-amber-500">
                    <Target className="w-4 h-4" />
                </div>
                <div>
                    <h3 className="font-bold text-white leading-none">Monthly Goal</h3>
                    <p className="text-[10px] text-amber-500/80 uppercase tracking-widest mt-1 font-bold">Community Target</p>
                </div>
            </div>

            {/* Progress Section */}
            <div className="mb-6 space-y-2">
                <div className="flex justify-between text-xs font-mono">
                    <span className="text-white">{formatMoney(currentAmount)}</span>
                    <span className="text-zinc-500">Target: {formatMoney(targetAmount)}</span>
                </div>

                <div className="relative h-4 w-full bg-black/40 rounded-full overflow-hidden border border-white/5">
                    <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${percentage}%` }}
                        transition={{ duration: 1.5, ease: "circOut" }}
                        className="h-full bg-gradient-to-r from-amber-600 to-amber-400 relative"
                    >
                        {/* Shine effect */}
                        <div className="absolute inset-0 bg-white/20 animate-pulse" />
                    </motion.div>
                </div>

                <div className="text-right">
                    <span className="text-[10px] text-amber-400/80 font-bold uppercase tracking-widest">
                        {percentage.toFixed(1)}% Reached
                    </span>
                </div>
            </div>

            {/* Rewards Section */}
            <div className="bg-white/5 rounded-lg p-3 border border-white/5">
                <div className="text-[10px] uppercase text-zinc-500 mb-3 font-bold flex items-center gap-1.5 tracking-wider">
                    <Gift className="w-3 h-3 text-emerald-500" />
                    Server-Wide Reward
                </div>

                <div className="space-y-2">
                    <RewardItem count={2} name="Silver Lootbox" rarity="silver" />
                    <RewardItem count={1} name="Platinum Lootbox" rarity="platinum" />
                    <RewardItem count={1} name="Diamond Lootbox" rarity="diamond" />
                    <RewardItem count={1} name="Prismatic Lootbox" rarity="prismatic" />
                </div>

                {isGoalReached && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="mt-4 text-center bg-amber-500/10 rounded-lg py-2 border border-amber-500/20"
                    >
                        <span className="text-xs font-black text-amber-400 uppercase animate-pulse">
                            GOAL REACHED! REWARDS UNLOCKED!
                        </span>
                    </motion.div>
                )}
            </div>
        </GamerCard>
    )
}

function RewardItem({ count, name, rarity }: { count: number, name: string, rarity: 'silver' | 'platinum' | 'diamond' | 'prismatic' }) {
    const colors = {
        silver: "text-zinc-300",
        platinum: "text-cyan-300",
        diamond: "text-blue-400",
        prismatic: "text-purple-400"
    };

    return (
        <div className="flex items-center text-xs">
            <span className="font-mono text-amber-500/80 mr-2">{count}x</span>
            <span className={`font-medium ${colors[rarity]}`}>{name}</span>
        </div>
    )
}
