"use client"

import { motion } from "framer-motion"
import { Coins, Trophy, Medal, ArrowUpRight } from "lucide-react"
import { cn } from "@/lib/utils"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { UserHoverCard } from "@/components/profile/user-hover-card"
import Link from "next/link"
import { EarnerEntry } from "@/types/leaderboard"

export function EarnersList({ players, currentUserPzName, startRank = 1, hideHeader = false }: { players: EarnerEntry[], currentUserPzName?: string, startRank?: number, hideHeader?: boolean }) {
    if (!players || players.length === 0) {
        return (
            <div className="text-center py-20 bg-white/5 rounded-xl border border-white/5 border-dashed">
                <span className="text-zinc-500 font-mono">No economy data found.</span>
            </div>
        )
    }

    const getRankStyles = (rank: number, isCurrentUser: boolean) => {
        let styles = "bg-zinc-950/40 border-white/5 hover:border-white/20 hover:bg-white/5"
        if (rank === 1) styles = "bg-gradient-to-r from-yellow-500/10 to-transparent border-yellow-500/30 hover:border-yellow-500/50 shadow-[inset_0_0_20px_rgba(234,179,8,0.05)]"
        else if (rank === 2) styles = "bg-gradient-to-r from-zinc-300/10 to-transparent border-zinc-300/30 hover:border-zinc-300/50"
        else if (rank === 3) styles = "bg-gradient-to-r from-orange-700/10 to-transparent border-orange-700/30 hover:border-orange-700/50"
        else if (rank <= 10) styles = "bg-gradient-to-r from-indigo-500/10 to-transparent border-indigo-500/20 hover:border-indigo-500/40"

        if (isCurrentUser) {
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
                <div className="hidden md:grid grid-cols-12 gap-2 px-4 py-2 mb-2 text-[10px] uppercase font-bold text-zinc-500 tracking-widest bg-card/40 border border-white/5 rounded-xl backdrop-blur-sm items-center">
                    <div className="col-span-1 text-center">Rank</div>
                    <div className="col-span-6 pl-2">Survivor</div>
                    <div className="col-span-5 text-right pr-4">Total Wealth</div>
                </div>
            )}

            <div className="space-y-2">
                {players.map((player, index) => {
                    const rank = player.rank || (startRank + index)
                    const badge = getRankBadgeObj(rank)
                    const BadgeIcon = badge.icon
                    const isCurrentUser = !!(currentUserPzName && player.username === currentUserPzName)

                    return (
                        <motion.div
                            key={player.username}
                            className={cn(
                                "relative grid grid-cols-12 gap-2 md:gap-4" +
                                " p-3 items-center rounded-xl border transition-all duration-300 group overflow-hidden isolation-auto",
                                getRankStyles(rank, isCurrentUser)
                            )}
                        >
                            {/* Current User Stripes */}
                            {isCurrentUser && (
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

                            {/* Survivor Info - Expanded to col-span-6 */}
                            <div className="col-span-10 md:col-span-6 flex items-center gap-3 relative z-10 pl-2 md:pl-0">
                                {/* Avatar */}
                                <UserHoverCard author={{
                                    name: player.character_name,
                                    username: player.username,
                                    routingId: player.username,
                                    faction: player.faction_tag || player.faction_name,
                                    avatarUrl: player.avatar_url,
                                    fallback: player.username?.substring(0, 2).toUpperCase()
                                }}>
                                    <Link href={`/${player.username}`} className="cursor-pointer block">
                                        <Avatar className="h-9 w-9 md:h-10 md:w-10 border border-white/10 hover:ring-2 hover:ring-primary/50 transition-all">
                                            <AvatarImage src={player.avatar_url} />
                                            <AvatarFallback className="bg-zinc-800 text-xs font-bold">
                                                {player.username?.substring(0, 2).toUpperCase()}
                                            </AvatarFallback>
                                        </Avatar>
                                    </Link>
                                </UserHoverCard>

                                <div className="flex flex-col justify-center">
                                    <Link href={`/${player.username}`} className="flex items-center gap-1.5 min-w-0 group/name cursor-pointer">
                                        <span className={cn(
                                            "font-black text-sm md:text-base tracking-tight transition-colors truncate group-hover/name:text-primary group-hover/name:underline decoration-primary/30 underline-offset-2 decoration-2",
                                            rank <= 3 ? "text-white drop-shadow-md" : "text-zinc-200"
                                        )}>
                                            {player.character_name}
                                        </span>
                                        <ArrowUpRight className="w-3 h-3 text-primary opacity-0 -translate-x-1 group-hover/name:opacity-100 group-hover/name:translate-x-0 transition-all duration-300" />
                                    </Link>
                                    <div className="flex items-center gap-1 mt-0.5">
                                        <span className="px-1.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[9px] md:text-[10px] text-zinc-500 font-mono uppercase tracking-wider">
                                            @{player.username}
                                        </span>
                                        {(player.faction_tag || player.faction_name) && player.faction_name !== 'Loner' && (
                                            <span className="px-1.5 py-0.5 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-[9px] md:text-[10px] text-yellow-500 font-bold font-mono uppercase tracking-wider">
                                                {player.faction_tag || player.faction_name?.substring(0, 3)}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Context Stats REMOVED */}

                            {/* Total Earned - Expanded to col-span-5 */}
                            <div className="col-span-12 md:col-span-5 flex md:block justify-end items-center relative z-10 border-t md:border-t-0 border-white/5 pt-2 md:pt-0 mt-2 md:mt-0">
                                <div className="flex flex-col items-end">
                                    <span className="md:hidden text-[10px] text-zinc-600 uppercase font-black tracking-widest mb-0.5">Total Wealth</span>
                                    <div className="flex items-center gap-2">
                                        <Coins className={cn(
                                            "w-5 h-5",
                                            rank === 1 ? "text-yellow-400" : "text-yellow-600/50"
                                        )} />
                                        <span className={cn(
                                            "font-black text-2xl md:text-2xl font-mono tracking-tighter",
                                            rank === 1 ? "text-yellow-400 drop-shadow-[0_0_15px_rgba(250,204,21,0.4)]" :
                                                rank === 2 ? "text-zinc-200 drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]" :
                                                    "text-primary"
                                        )}>
                                            ${Number(player.total_earned).toLocaleString()}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Decorative Glow */}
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
