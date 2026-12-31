"use client"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Trophy, Users, Wallet, Gift, CheckCircle2 } from "lucide-react"
import { GamerCard } from "@/components/ui/gamer-ui"

interface RewardRule {
    rank_start: number
    rank_end?: number | null
    description?: string // Legacy support
    descriptions?: string[] // New array
}

interface SeasonRewardsWidgetProps {
    rewards?: {
        overall?: RewardRule[]
        earners?: RewardRule[]
        factions?: RewardRule[]
    } | null
}

export function SeasonRewardsWidget({ rewards }: SeasonRewardsWidgetProps) {
    if (!rewards || Object.keys(rewards).length === 0) return null
    if (!rewards.overall?.length && !rewards.earners?.length && !rewards.factions?.length) return null

    return (
        <GamerCard className="p-6">
            {/* Header */}
            <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-purple-500/10 text-purple-500">
                    <Gift className="h-5 w-5" />
                </div>
                <div>
                    <h3 className="font-bold text-white leading-none">Season Rewards</h3>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-1">Rank & Prizes</p>
                </div>
            </div>

            {/* Content */}
            <Tabs defaultValue="overall" className="w-full">
                <TabsList className="w-full h-8 bg-black/40 border border-white/5 mb-4">
                    <TabsTrigger value="overall" className="flex-1 text-[10px] h-6 data-[state=active]:bg-purple-500/20 data-[state=active]:text-purple-300">
                        Overall
                    </TabsTrigger>
                    <TabsTrigger value="earners" className="flex-1 text-[10px] h-6 data-[state=active]:bg-yellow-500/20 data-[state=active]:text-yellow-300">
                        Earners
                    </TabsTrigger>
                    <TabsTrigger value="factions" className="flex-1 text-[10px] h-6 data-[state=active]:bg-blue-500/20 data-[state=active]:text-blue-300">
                        Factions
                    </TabsTrigger>
                </TabsList>

                {['overall', 'earners', 'factions'].map((key) => {
                    const rules = (rewards as any)[key] as RewardRule[] | undefined
                    return (
                        <TabsContent key={key} value={key} className="space-y-3 m-0 animate-in fade-in slide-in-from-bottom-2">
                            {rules && rules.length > 0 ? (
                                rules.map((rule, idx) => {
                                    // Merge legacy description into list if needed
                                    const lines = rule.descriptions && rule.descriptions.length > 0
                                        ? rule.descriptions
                                        : rule.description ? [rule.description] : []

                                    if (lines.length === 0) return null

                                    return (
                                        <div key={idx} className="flex gap-3 text-xs border border-white/5 rounded p-3 bg-white/[0.02] hover:bg-white/[0.04] transition-colors group">
                                            {/* Rank Badge */}
                                            <div className="w-10 shrink-0 flex flex-col items-center justify-start pt-0.5 border-r border-white/5 pr-2">
                                                <span className="text-[9px] uppercase text-zinc-500 font-bold mb-0.5">Rank</span>
                                                <div className="font-mono text-white font-black leading-none text-center">
                                                    {rule.rank_end && rule.rank_end !== rule.rank_start ? (
                                                        <div className="flex flex-col items-center gap-0.5">
                                                            <span>{rule.rank_start}</span>
                                                            <div className="w-0.5 h-2 bg-zinc-700/50 rounded-full" />
                                                            <span>{rule.rank_end}</span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-lg">#{rule.rank_start}</span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Rewards List */}
                                            <div className="flex-1 flex flex-col justify-center gap-2">
                                                {lines.map((line, lIdx) => (
                                                    <div key={lIdx} className="flex items-start gap-2 text-zinc-300">
                                                        <div className="mt-1.5 w-1 h-1 rounded-full bg-purple-500 shrink-0 shadow-[0_0_4px_currentColor]" />
                                                        <span className="leading-tight font-medium">{line}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )
                                })
                            ) : (
                                <div className="text-center py-8 text-zinc-600 text-xs italic border-2 border-dashed border-white/5 rounded-lg">
                                    No active rewards.
                                </div>
                            )}
                        </TabsContent>
                    )
                })}
            </Tabs>
        </GamerCard>
    )
}
