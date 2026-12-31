"use client"

import { motion } from "framer-motion"
import { Skull, Crosshair, Trophy, Medal, Users, Shield, Coins, Clock } from "lucide-react"
import { cn } from "@/lib/utils"
import { FactionEntry } from "@/types/leaderboard"
import { FactionHoverCard } from "./faction-hover-card"

export function FactionsList({ factions, startRank = 1, hideHeader = false, weights, currentFactionName }: { factions: FactionEntry[], startRank?: number, hideHeader?: boolean, weights?: any, currentFactionName?: string }) {
    if (!factions || factions.length === 0) {
        return (
            <div className="text-center py-20 bg-white/5 rounded-xl border border-white/5 border-dashed">
                <span className="text-zinc-500 font-mono">No factions found.</span>
            </div>
        )
    }

    const W_ZOMBIE = Number(weights?.zombie_kills || 5)
    const W_BANDIT = Number(weights?.bandit_kills || 10)
    const W_TIME = Number(weights?.survival_hours || 1)
    const W_ECONOMY = Number(weights?.economy || 0.5)

    const getRankStyles = (rank: number, isUserFaction: boolean) => {
        let styles = "bg-zinc-950/40 border-white/5 hover:border-white/20 hover:bg-white/5"
        if (rank === 1) styles = "bg-gradient-to-r from-yellow-500/10 to-transparent border-yellow-500/30 hover:border-yellow-500/50 shadow-[inset_0_0_20px_rgba(234,179,8,0.05)]"
        else if (rank === 2) styles = "bg-gradient-to-r from-zinc-300/10 to-transparent border-zinc-300/30 hover:border-zinc-300/50"
        else if (rank === 3) styles = "bg-gradient-to-r from-orange-700/10 to-transparent border-orange-700/30 hover:border-orange-700/50"
        else if (rank <= 10) styles = "bg-gradient-to-r from-indigo-500/10 to-transparent border-indigo-500/20 hover:border-indigo-500/40"

        if (isUserFaction) {
            return cn(styles, "!border-primary/50 !ring-1 !ring-primary/30")
        }
        return styles
    }

    const getRankBadgeObj = (rank: number) => {
        if (rank === 1) return { icon: Trophy, color: "text-yellow-500", fill: "fill-yellow-500/20", bg: "bg-yellow-500/10", border: "border-yellow-500/20" }
        if (rank === 2) return { icon: Medal, color: "text-zinc-300", fill: "fill-zinc-300/20", bg: "bg-zinc-500/10", border: "border-zinc-500/20" }
        if (rank === 3) return { icon: Medal, color: "text-orange-600", fill: "fill-orange-600/20", bg: "bg-orange-600/10", border: "border-orange-600/20" }
        return { icon: null, color: rank <= 10 ? "text-indigo-400" : "text-zinc-500", bg: rank <= 10 ? "bg-indigo-500/10" : "bg-white/5", border: rank <= 10 ? "border-indigo-500/20" : "border-white/10" }
    }

    return (
        <div className="w-full space-y-2">
            {/* Header */}
            {!hideHeader && (
                <div className="hidden md:grid grid-cols-[4.5rem_3.5fr_4fr_3fr] gap-2 px-4 py-2 mb-2 text-[10px] uppercase font-bold text-zinc-500 tracking-widest bg-card/40 border border-white/5 rounded-xl backdrop-blur-sm items-center">
                    <div className="text-center">Rank</div>
                    <div className="pl-2">Faction</div>
                    <div className="text-center">War Stats</div>
                    <div className="text-right pr-4">Total Score</div>
                </div>
            )}

            <div className="space-y-2">
                {factions.map((faction, index) => {
                    const rank = faction.rank || (startRank + index)
                    const badge = getRankBadgeObj(rank)
                    const BadgeIcon = badge.icon
                    const isUserFaction = !!(currentFactionName && faction.faction_name === currentFactionName)

                    const pts_zombie = faction.total_zombie_kills * W_ZOMBIE
                    const pts_bandit = faction.total_bandit_kills * W_BANDIT
                    const pts_time = Math.floor(faction.total_survival_hours) * W_TIME
                    const pts_economy = Math.floor(Number(faction.total_economy_earned) * W_ECONOMY)

                    return (
                        <motion.div
                            key={faction.faction_name}
                            className={cn(
                                "relative grid grid-cols-12 md:grid-cols-[4.5rem_3.5fr_4fr_3fr] gap-2 md:gap-4" +
                                " p-3 items-center rounded-xl border transition-all duration-300 group overflow-hidden isolation-auto",
                                getRankStyles(rank, isUserFaction)
                            )}
                        >
                            {/* User Faction Stripes Texture */}
                            {isUserFaction && (
                                <div className="absolute inset-0 pointer-events-none z-0 bg-[repeating-linear-gradient(45deg,transparent,transparent_10px,rgba(255,255,255,0.03)_10px,rgba(255,255,255,0.03)_20px)] opacity-50" />
                            )}

                            {/* Rank Badge */}
                            <div className="col-span-2 md:col-span-1 flex justify-center items-center relative z-10">
                                <div className={cn(
                                    "w-8 h-8 md:w-10 md:h-10 flex items-center justify-center rounded-lg border backdrop-blur-sm transition-transform group-hover:scale-110 shadow-lg",
                                    badge.bg, badge.border
                                )}>
                                    {BadgeIcon ? (
                                        <BadgeIcon className={cn("w-4 h-4 md:w-5 md:h-5", badge.color, badge.fill)} />
                                    ) : (
                                        <span className={cn("font-black text-sm md:text-lg italic", badge.color)}>#{rank}</span>
                                    )}
                                </div>
                            </div>

                            {/* Faction Info */}
                            <div className="col-span-10 md:col-span-1 flex items-center gap-3 relative z-10 pl-2 md:pl-0">
                                {/* Faction Logo / Icon Placeholder */}
                                <div className="h-9 w-9 md:h-10 md:w-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:border-primary/30 transition-colors overflow-hidden">
                                    {faction.faction_image_url ? (
                                        <img
                                            src={faction.faction_image_url}
                                            alt={faction.faction_name}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <Shield className="w-4 h-4 md:w-5 md:h-5 text-zinc-500 group-hover:text-primary transition-colors" />
                                    )}
                                </div>

                                <div className="flex flex-col justify-center">
                                    <span className={cn(
                                        "font-black text-sm md:text-base tracking-tight transition-colors truncate group-hover:text-primary",
                                        rank <= 3 ? "text-white" : "text-zinc-200"
                                    )}>
                                        {faction.faction_name}
                                    </span>
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <span className="px-1.5 py-0.5 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-[9px] md:text-[10px] text-yellow-500 font-bold font-mono uppercase tracking-wider">
                                            {faction.faction_tag || faction.faction_name?.substring(0, 3)}
                                        </span>
                                        <FactionHoverCard faction={{
                                            name: faction.faction_name,
                                            tag: faction.faction_tag || faction.faction_name?.substring(0, 3),
                                            members: faction.members_json?.map((m: any) => ({ ...m, role: m.role || 'member' })),
                                            totalScore: faction.total_score,
                                            rank: rank
                                        }}>
                                            <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] text-zinc-400 font-bold uppercase tracking-wider cursor-help hover:bg-white/10 hover:text-zinc-200 transition-colors">
                                                <Users className="w-3 h-3" />
                                                {faction.member_count}
                                            </span>
                                        </FactionHoverCard>
                                    </div>
                                </div>
                            </div>

                            {/* War Stats */}
                            <div className="col-span-12 md:col-span-1 flex items-center justify-start md:justify-center gap-1.5 relative z-10 mt-2 md:mt-0 pl-12 md:pl-0">
                                {/* Z-Kills Pill */}
                                <div className="flex flex-1 min-w-[100px] items-center gap-2 px-2 py-1 rounded bg-red-950/20 border border-red-500/10 hover:border-red-500/30 transition-colors group/pill justify-between">
                                    <Skull className="w-3 h-3 text-zinc-600 group-hover/pill:text-red-500 transition-colors shrink-0" />
                                    <div className="flex flex-col items-end">
                                        <span className="font-mono text-xs font-bold text-red-200/90 leading-none">{faction.total_zombie_kills.toLocaleString()}</span>
                                        <span className="text-[8px] font-mono text-red-500/60 font-medium leading-none mt-0.5">+{pts_zombie.toLocaleString()}</span>
                                    </div>
                                </div>

                                {/* B-Kills Pill */}
                                <div className="flex flex-1 min-w-[100px] items-center gap-2 px-2 py-1 rounded bg-orange-950/20 border border-orange-500/10 hover:border-orange-500/30 transition-colors group/pill justify-between">
                                    <Crosshair className="w-3 h-3 text-zinc-600 group-hover/pill:text-orange-500 transition-colors shrink-0" />
                                    <div className="flex flex-col items-end">
                                        <span className="font-mono text-xs font-bold text-orange-200/90 leading-none">{faction.total_bandit_kills.toLocaleString()}</span>
                                        <span className="text-[8px] font-mono text-orange-500/60 font-medium leading-none mt-0.5">+{pts_bandit.toLocaleString()}</span>
                                    </div>
                                </div>

                                {/* Eco Pill */}
                                <div className="flex flex-1 min-w-[100px] items-center gap-2 px-2 py-1 rounded bg-yellow-950/20 border border-yellow-500/10 hover:border-yellow-500/30 transition-colors group/pill justify-between">
                                    <Coins className="w-3 h-3 text-zinc-600 group-hover/pill:text-yellow-500 transition-colors shrink-0" />
                                    <div className="flex flex-col items-end">
                                        <span className="font-mono text-xs font-bold text-yellow-200/90 leading-none">${Number(faction.total_economy_earned).toLocaleString()}</span>
                                        <span className="text-[8px] font-mono text-yellow-500/60 font-medium leading-none mt-0.5">+{pts_economy.toLocaleString()}</span>
                                    </div>
                                </div>

                                {/* Time Pill */}
                                <div className="flex flex-1 min-w-[100px] items-center gap-2 px-2 py-1 rounded bg-emerald-950/20 border border-emerald-500/10 hover:border-emerald-500/30 transition-colors group/pill justify-between">
                                    <Clock className="w-3 h-3 text-zinc-600 group-hover/pill:text-emerald-500 transition-colors shrink-0" />
                                    <div className="flex flex-col items-end">
                                        <span className="font-mono text-xs font-bold text-emerald-200/90 leading-none">{Math.floor(faction.total_survival_hours)}h</span>
                                        <span className="text-[8px] font-mono text-emerald-500/60 font-medium leading-none mt-0.5">+{pts_time.toLocaleString()}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Score */}
                            <div className="col-span-12 md:col-span-1 flex md:block justify-end items-center relative z-10 border-t md:border-t-0 border-white/5 pt-2 md:pt-0 mt-2 md:mt-0">
                                <div className="flex flex-col items-end">
                                    <span className="md:hidden text-[10px] text-zinc-600 uppercase font-black tracking-widest mb-0.5">Total Score</span>
                                    <span className={cn(
                                        "font-black text-2xl md:text-3xl font-mono tracking-tighter",
                                        rank === 1 ? "text-yellow-400 drop-shadow-[0_0_15px_rgba(250,204,21,0.4)]" :
                                            rank === 2 ? "text-zinc-200 drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]" :
                                                rank === 3 ? "text-orange-400" :
                                                    "text-primary"
                                    )}>
                                        {Math.floor(faction.total_score).toLocaleString()}
                                    </span>
                                </div>
                            </div>

                            {/* Decorative Glow for Top 3 */}
                            {rank <= 3 && (
                                <div className={cn(
                                    "absolute -right-20 -top-20 w-64 h-64 bg-opacity-20 blur-[100px] rounded-full pointer-events-none z-0",
                                    rank === 1 ? "bg-yellow-500/10" :
                                        rank === 2 ? "bg-zinc-400/10" :
                                            "bg-orange-600/10"
                                )} />
                            )}
                        </motion.div>
                    )
                })}
            </div>
        </div>
    )
}
