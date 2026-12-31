"use client"

import { motion } from "framer-motion"
import { Skull, Crosshair, User, Clock, Coins, Trophy, Medal, ArrowUpRight } from "lucide-react"
import { cn } from "@/lib/utils"
// import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar" // Removing unused imports
import { ProfileAvatar } from "@/components/profile/profile-avatar"
import { UserHoverCard } from "@/components/profile/user-hover-card"
import { DecorationRenderer } from "@/components/profile/decoration-renderer"
import Link from "next/link"

export function RankingList({ players, weights, hideHeader = false, currentUserPzName, startRank = 1 }: { players: any[], weights?: any, hideHeader?: boolean, currentUserPzName?: string, startRank?: number }) {
    if (!players || players.length === 0) {
        return (
            <div className="text-center py-20 bg-white/5 rounded-xl border border-white/5 border-dashed">
                <span className="text-zinc-500 font-mono">No active participants found in this timeline.</span>
            </div>
        )
    }

    // Points Weights - Use passed weights or defaults
    const W_ZOMBIE = Number(weights?.zombie_kills || 5)
    const W_BANDIT = Number(weights?.bandit_kills || 10)
    const W_TIME = Number(weights?.survival_hours || 1)
    const W_ECONOMY = Number(weights?.economy || 0.5)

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
            {/* Header - Subtle */}
            {!hideHeader && (
                <div className="hidden md:grid grid-cols-[80px_1fr_260px] lg:grid-cols-[80px_1fr_420px] gap-0 px-0 py-2 mb-2 text-[10px] uppercase font-bold text-zinc-500 tracking-widest bg-card/40 border border-white/5 rounded-xl backdrop-blur-sm items-center">
                    <div className="text-center">Rank</div>
                    <div className="pl-4">Survivor</div>
                    <div className="pr-4 text-right">Performance & Score</div>
                </div>
            )}


            <div className="space-y-2">
                {players.map((player, index) => {
                    const rank = player.rank || (startRank + index)
                    const badge = getRankBadgeObj(rank)
                    const BadgeIcon = badge.icon
                    const isCurrentUser = !!(currentUserPzName && player.username === currentUserPzName)

                    // Calc Contribution
                    const pts_zombie = player.kills_zombies * W_ZOMBIE
                    const pts_bandit = player.kills_bandits * W_BANDIT
                    const pts_time = Math.floor(player.hours_survived) * W_TIME
                    const pts_economy = Math.floor(Number(player.economy_earned) * W_ECONOMY)

                    return (
                        <motion.div
                            key={player.username}
                            className={cn(
                                "relative grid grid-cols-1 md:grid-cols-[80px_1fr_260px] lg:grid-cols-[80px_1fr_420px] items-stretch" +
                                " rounded-xl border transition-all duration-300 group overflow-hidden isolation-auto",
                                getRankStyles(rank, isCurrentUser)
                            )}
                        >
                            {/* Current User Stripes Texture */}
                            {isCurrentUser && (
                                <div className="absolute inset-0 pointer-events-none z-0 bg-[repeating-linear-gradient(45deg,transparent,transparent_10px,rgba(255,255,255,0.03)_10px,rgba(255,255,255,0.03)_20px)] opacity-50" />
                            )}


                            {/* Rank Badge Container */}
                            <div className="flex items-center justify-center p-2 border-r border-white/5 bg-black/20 relative z-10 self-stretch rounded-t-xl md:rounded-tr-none md:rounded-l-xl">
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

                            {/* Player Info Container */}
                            <div className="flex items-center gap-3 p-3 relative z-10 flex-1 min-w-0 overflow-hidden">
                                {/* Background Banner for Leaderboard Item */}
                                {player.banner_url && (
                                    <div className="absolute inset-0 z-0 opacity-100 pointer-events-none">
                                        <DecorationRenderer
                                            src={player.banner_url}
                                            metadata={player.banner_metadata}
                                            className="w-full h-full object-cover"
                                        />
                                        {/* Gradient Overlay for Readability */}
                                        <div className="absolute inset-0 bg-gradient-to-r from-zinc-950/95 via-zinc-950/80 to-transparent" />
                                    </div>
                                )}
                                {/* Avatar with Hover Card */}
                                <UserHoverCard author={{
                                    name: player.character_name?.trim() || player.username,
                                    username: player.username,
                                    routingId: player.username,
                                    faction: player.faction_tag || player.faction_name,
                                    avatarUrl: player.avatar_url,
                                    fallback: (player.character_name?.trim() || player.username || "?").substring(0, 2).toUpperCase(),
                                    banner: player.banner_url ? {
                                        asset_url: player.banner_url,
                                        metadata: player.banner_metadata
                                    } : null,
                                    rank: player.tebex_rank, // Pass fetched Tebex Rank
                                    equippedBorder: player.border_url ? {
                                        asset_url: player.border_url,
                                        metadata: player.border_metadata
                                    } : null
                                }}>
                                    <Link href={`/${player.username}`} className="cursor-pointer block relative z-10">
                                        <ProfileAvatar
                                            src={player.avatar_url}
                                            fallback={(player.character_name?.trim() || player.username || "?").substring(0, 2).toUpperCase()}
                                            className="h-9 w-9 md:h-10 md:w-10"
                                            border={player.border_url ? {
                                                asset_url: player.border_url,
                                                metadata: player.border_metadata
                                            } : null}
                                            animateOnHover={false}
                                        />
                                    </Link>
                                </UserHoverCard>

                                <div className="flex flex-col justify-center min-w-0 relative z-10">
                                    <Link href={`/${player.username}`} className="flex items-center gap-1.5 min-w-0 group/name cursor-pointer">
                                        <span className={cn(
                                            "font-black text-sm md:text-base tracking-tight transition-colors truncate group-hover/name:text-primary group-hover/name:underline decoration-primary/30 underline-offset-2 decoration-2",
                                            rank <= 3 ? "text-white drop-shadow-md" : (player.banner_url ? "text-zinc-100" : "text-zinc-200")
                                        )}>
                                            {player.character_name?.trim() || player.username}
                                        </span>
                                        <ArrowUpRight className="w-3 h-3 text-primary opacity-0 -translate-x-1 group-hover/name:opacity-100 group-hover/name:translate-x-0 transition-all duration-300" />
                                    </Link>
                                    <div className="flex items-center gap-1 mt-0.5">
                                        <span className="px-1.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[9px] md:text-[10px] text-zinc-500 font-mono uppercase tracking-wider">
                                            @{player.username}
                                        </span>
                                        {(player.faction_tag || player.faction_name) && player.faction_name !== 'Loner' && (
                                            <span className="px-1.5 py-0.5 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-[9px] md:text-[10px] text-yellow-500 font-bold font-mono uppercase tracking-wider hover:bg-yellow-500/20 transition-colors cursor-help" title={player.faction_name}>
                                                {player.faction_tag || player.faction_name.substring(0, 3)}
                                            </span>
                                        )}
                                        {player.tebex_rank && (
                                            <span
                                                className="px-1.5 py-0.5 rounded-full border text-[9px] md:text-[10px] font-mono uppercase tracking-wider bg-opacity-10"
                                                style={{
                                                    borderColor: (player.tebex_rank.rank_color || '#fed405') + '50',
                                                    backgroundColor: (player.tebex_rank.rank_color || '#fed405') + '10',
                                                    color: player.tebex_rank.rank_color || '#fed405',
                                                }}
                                            >
                                                {player.tebex_rank.name}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Performance Stats & Score Container (Grid Right Column) */}
                            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-end gap-3 md:gap-4 p-3 border-t md:border-t-0 md:border-l border-white/5 bg-black/20 relative z-10 self-stretch rounded-b-xl md:rounded-bl-none md:rounded-r-xl overflow-hidden">
                                {/* Stat Pills (Wraps into 2x2 on medium screens, a line on lg) */}
                                <div className="grid grid-cols-2 lg:flex gap-1.5 flex-1 lg:flex-none">
                                    {/* Z-Kills Pill */}
                                    <div className="flex flex-col items-center justify-center p-1.5 rounded bg-red-950/20 border border-red-500/10 hover:border-red-500/30 transition-colors group/pill min-w-[60px]">
                                        <Skull className="w-3 h-3 text-zinc-600 group-hover/pill:text-red-500 mb-1" />
                                        <span className="font-mono text-xs font-bold text-red-200/90 leading-none">{player.kills_zombies.toLocaleString()}</span>
                                    </div>

                                    {/* B-Kills Pill */}
                                    <div className="flex flex-col items-center justify-center p-1.5 rounded bg-orange-950/20 border border-orange-500/10 hover:border-orange-500/30 transition-colors group/pill min-w-[60px]">
                                        <Crosshair className="w-3 h-3 text-zinc-600 group-hover/pill:text-orange-500 mb-1" />
                                        <span className="font-mono text-xs font-bold text-orange-200/90 leading-none">{player.kills_bandits.toLocaleString()}</span>
                                    </div>

                                    {/* Eco Pill */}
                                    <div className="flex flex-col items-center justify-center p-1.5 rounded bg-yellow-950/20 border border-yellow-500/10 hover:border-yellow-500/30 transition-colors group/pill min-w-[60px]">
                                        <Coins className="w-3 h-3 text-zinc-600 group-hover/pill:text-yellow-500 mb-1" />
                                        <span className="font-mono text-xs font-bold text-yellow-200/90 leading-none">${(Number(player.economy_earned) / 1000).toFixed(1)}k</span>
                                    </div>

                                    {/* Time Pill */}
                                    <div className="flex flex-col items-center justify-center p-1.5 rounded bg-emerald-950/20 border border-emerald-500/10 hover:border-emerald-500/30 transition-colors group/pill min-w-[60px]">
                                        <Clock className="w-3 h-3 text-zinc-600 group-hover/pill:text-emerald-500 mb-1" />
                                        <span className="font-mono text-xs font-bold text-emerald-200/90 leading-none">{Math.floor(player.hours_survived)}h</span>
                                    </div>
                                </div>

                                {/* Score - Big & Bold */}
                                <div className="flex flex-col items-end justify-center pl-0 md:pl-2 lg:pl-4 md:border-l border-white/5 min-w-0 md:w-[110px] lg:w-[120px] shrink-0">
                                    <span className="text-[9px] text-zinc-600 uppercase font-black tracking-widest mb-0.5 whitespace-nowrap">Score</span>
                                    <span className={cn(
                                        "font-black text-2xl font-mono tracking-tighter leading-none truncate w-full text-right",
                                        rank === 1 ? "text-yellow-400 drop-shadow-[0_0_15px_rgba(250,204,21,0.4)]" :
                                            rank === 2 ? "text-zinc-200 drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]" :
                                                rank === 3 ? "text-orange-400" :
                                                    "text-primary"
                                    )}>
                                        {parseInt(player.points).toLocaleString()}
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
            </div >
        </div >
    )
}
