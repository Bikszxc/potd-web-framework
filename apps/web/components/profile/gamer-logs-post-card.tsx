import { Card } from "@/components/ui/card"
import { Skull, Clock, Crosshair, MessageSquare, Flame, AlertTriangle, FileWarning, Heart, User, Share2, Trophy, Medal, ArrowUp, ArrowDown, Minus, Coins } from "lucide-react"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface GamerLogsPostCardProps {
    post: any
    currentUser: any
    onLike?: (postId: string) => void
    onComment?: () => void
    onShare?: () => void
    likes?: number
    comments?: number
    userHasLiked?: boolean
    hideActions?: boolean
}

export function GamerLogsPostCard({ post, currentUser, onLike, onComment, onShare, likes, comments, userHasLiked, hideActions }: GamerLogsPostCardProps) {
    const { type } = post
    const stats = post.data || {}

    // Configuration for different card types
    const getConfig = () => {
        switch (type) {
            case 'leaderboard_season_upcoming':
                return {
                    theme: "blue",
                    icon: Clock,
                    title: "Season Upcoming",
                    borderColor: "border-blue-600",
                    gradientFrom: "from-blue-950/20",
                    gradientVia: "via-black/80",
                    gradientTo: "to-blue-950/20",
                    textColor: "text-blue-500",
                    stripeColor: "from-blue-900/40 via-blue-900/40",
                    stamp: "UPCOMING",
                    stampColor: "text-blue-500/50 border-blue-500/30",
                    watermark: Clock
                }
            case 'leaderboard_season_started':
                return {
                    theme: "emerald",
                    icon: Flame,
                    title: "Season Started",
                    borderColor: "border-emerald-600",
                    gradientFrom: "from-emerald-950/20",
                    gradientVia: "via-black/80",
                    gradientTo: "to-emerald-950/20",
                    textColor: "text-emerald-500",
                    stripeColor: "from-emerald-900/40 via-emerald-900/40",
                    stamp: "ACTIVE",
                    stampColor: "text-emerald-500/50 border-emerald-500/30",
                    watermark: Flame
                }
            case 'leaderboard_season_ended':
                return {
                    theme: "amber",
                    icon: AlertTriangle,
                    title: "Season Ended",
                    borderColor: "border-amber-600",
                    gradientFrom: "from-amber-950/20",
                    gradientVia: "via-black/80",
                    gradientTo: "to-amber-950/20",
                    textColor: "text-amber-500",
                    stripeColor: "from-amber-900/40 via-amber-900/40",
                    stamp: "FINISHED",
                    stampColor: "text-amber-500/50 border-amber-500/30",
                    watermark: AlertTriangle
                }
            case 'leaderboard_rank_change':
                return {
                    theme: "purple",
                    icon: Crosshair, // Or a customized Trophy/Arrow icon
                    title: "Rank Update",
                    borderColor: "border-purple-600",
                    gradientFrom: "from-purple-950/20",
                    gradientVia: "via-black/80",
                    gradientTo: "to-purple-950/20",
                    textColor: "text-purple-500",
                    stripeColor: "from-purple-900/40 via-purple-900/40",
                    stamp: "SURPASSED",
                    stampColor: "text-purple-500/50 border-purple-500/30",
                    watermark: Crosshair // Or Trophy
                }
            case 'death_log':
            default:
                return {
                    theme: "red",
                    icon: FileWarning,
                    title: "Death Record",
                    borderColor: "border-red-600",
                    gradientFrom: "from-red-950/20",
                    gradientVia: "via-black/80",
                    gradientTo: "to-red-950/20",
                    textColor: "text-red-500",
                    stripeColor: "from-red-900/40 via-red-900/40",
                    stamp: "DECEASED",
                    stampColor: "text-red-700/50 border-red-700/30",
                    watermark: Skull
                }
        }
    }

    const config = getConfig()
    const Icon = config.icon
    const WatermarkIcon = config.watermark

    // --- Death Log Specific Data ---
    const hours = stats.hours_survived || 0
    const kills = stats.zombie_kills || 0
    const characterName = type === 'leaderboard_rank_change'
        ? (stats.season_name || "Unknown Season")
        : (stats.character_name?.trim() || post.author?.characterName?.trim() || post.author?.pz_username || post.author?.username || "Unknown Survivor")
    const profession = stats.profession || "Survivor"
    const weapon = stats.favorite_weapon || "Bare Hands"
    const weaponName = weapon.split('[')[0]?.trim() || weapon
    const banditKills = stats.bandit_kills || 0
    const survivorKills = stats.survivor_kills || 0
    const daysSurvived = Math.floor(hours / 24)
    const hoursSurvived = Math.floor(hours % 24)

    // --- Leaderboard Specific Data ---
    const surpassedName = stats.surpassed_name
    const surpassedRank = stats.surpassed_rank
    const category = stats.category // "Overall", "Top Earners", "Top Factions"

    // --- Season Data ---
    const seasonName = stats.season_name
    const seasonLogo = stats.logo_url
    const startAt = stats.start_at
    const endAt = stats.end_at
    const isSeasonPost = type && type.startsWith('leaderboard_season')

    // Extract author info
    const author = post.author || {}
    const pzUsername = author.routingId || author.pz_username
    const factionTag = author.faction || author.faction_tag

    // Helper to format date nicely
    const formatDate = (dateString: string) => {
        if (!dateString) return "TBA"
        return new Date(dateString).toLocaleDateString(undefined, {
            month: 'long', day: 'numeric', year: 'numeric'
        })
    }

    // Style mapping to prevent Tailwind purging dynamic classes  
    const themeStyles: Record<string, { active: string; inactive: string; icon: string }> = {
        blue: {
            active: "text-blue-400 bg-blue-950/30 hover:bg-blue-950/50",
            inactive: "text-blue-500/60 hover:text-blue-400 hover:bg-blue-950/10",
            icon: "fill-blue-500 text-blue-500"
        },
        emerald: {
            active: "text-emerald-400 bg-emerald-950/30 hover:bg-emerald-950/50",
            inactive: "text-emerald-500/60 hover:text-emerald-400 hover:bg-emerald-950/10",
            icon: "fill-emerald-500 text-emerald-500"
        },
        amber: {
            active: "text-amber-400 bg-amber-950/30 hover:bg-amber-950/50",
            inactive: "text-amber-500/60 hover:text-amber-400 hover:bg-amber-950/10",
            icon: "fill-amber-500 text-amber-500"
        },
        purple: {
            active: "text-purple-400 bg-purple-950/30 hover:bg-purple-950/50",
            inactive: "text-purple-500/60 hover:text-purple-400 hover:bg-purple-950/10",
            icon: "fill-purple-500 text-purple-500"
        },
        red: {
            active: "text-red-400 bg-red-950/30 hover:bg-red-950/50",
            inactive: "text-red-500/60 hover:text-red-400 hover:bg-red-950/10",
            icon: "fill-red-500 text-red-500"
        }
    }

    const currentThemeStyle = themeStyles[config.theme] || themeStyles.red

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            whileHover={{ y: -4, scale: 1.01 }}
            transition={{ duration: 0.3 }}
            className="group relative"
        >
            {/* Caution/Hazard Striping (Top) */}
            <div className={`h-1.5 w-full bg-repeating-linear-gradient-45 ${config.stripeColor} to-transparent from-[10px] via-[20px] to-[20px] rounded-t-xl opacity-50`} />

            <Card className={`relative bg-gradient-to-r ${config.gradientFrom} ${config.gradientVia} ${config.gradientTo} backdrop-blur-sm border-white/5 border-l-[4px] ${config.borderColor} rounded-lg overflow-hidden shadow-2xl hover:shadow-[0_0_20px_rgba(0,0,0,0.3)] transition-all duration-300 p-0 gap-0`}>
                {/* Watermark */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.03] pointer-events-none scale-150 rotate-[-12deg]">
                    <WatermarkIcon className={`h-64 w-64 ${config.textColor}`} />
                </div>

                <div className="px-3 py-4 relative">
                    {/* Header: Hide for Season Posts (System) */}
                    {!isSeasonPost && (
                        <div className={`flex items-start justify-between mb-3 border-b border-white/5 pb-2`}>
                            <div className="space-y-0.5">
                                <div className={`flex items-center gap-2 ${config.textColor} font-mono text-[10px] tracking-[0.2em] font-bold uppercase mb-0.5`}>
                                    <Icon className="h-3 w-3" />
                                    {config.title}
                                </div>
                                <h2 className="text-xl font-black text-white tracking-tight uppercase leading-none flex items-center gap-2">
                                    {characterName}
                                    {pzUsername && pzUsername !== 'System' && (
                                        <span className="text-[10px] bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded-full border border-white/10 font-mono tracking-normal font-medium uppercase">
                                            @{pzUsername}
                                        </span>
                                    )}
                                    {factionTag && (
                                        <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full border border-primary/20 font-mono tracking-wider font-medium">
                                            {factionTag}
                                        </span>
                                    )}
                                    {author.rank && (
                                        <span
                                            className="text-[10px] px-1.5 py-0.5 rounded-full border font-mono tracking-wider font-medium uppercase bg-opacity-10"
                                            style={{
                                                borderColor: (author.rank.rank_color || '#fed405') + '50',
                                                backgroundColor: (author.rank.rank_color || '#fed405') + '10',
                                                color: author.rank.rank_color || '#fed405',
                                            }}
                                        >
                                            {author.rank.name}
                                        </span>
                                    )}
                                </h2>
                                <div className="text-[10px] font-mono text-zinc-500 flex items-center gap-3 pt-1">
                                    <span>ID: #{post.id?.slice(0, 8).toUpperCase()}</span>
                                    <span className="opacity-30">|</span>
                                    <span>{(() => {
                                        const rawDate = post.createdAt || post.created_at;
                                        const date = new Date(rawDate);
                                        if (rawDate && !isNaN(date.getTime())) {
                                            const d = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
                                            const t = date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
                                            return `${d} ${t}`;
                                        }
                                        return post.timestamp || "Unknown Date";
                                    })()}</span>
                                </div>
                            </div>

                            {/* Stamp */}
                            <div className={`border-[2px] ${config.stampColor} rounded px-2 py-0.5 font-black text-sm uppercase tracking-widest rotate-[-6deg] opacity-80 select-none`}>
                                {config.stamp}
                            </div>
                        </div>
                    )}

                    {/* Season Header Alternative */}
                    {isSeasonPost && (
                        <div className="flex items-center gap-4 mb-4 border-b border-white/5 pb-4">
                            {/* Season Logo */}
                            <div className={`h-16 w-16 rounded-lg bg-${config.theme}-950/50 border border-${config.theme}-500/20 flex items-center justify-center overflow-hidden shrink-0 shadow-lg`}>
                                {seasonLogo ? (
                                    <img src={seasonLogo} alt="Season Logo" className="h-full w-full object-cover" />
                                ) : (
                                    <Icon className={`h-8 w-8 ${config.textColor}`} />
                                )}
                            </div>

                            <div className="flex-1">
                                <div className={`flex items-center gap-2 ${config.textColor} font-mono text-[10px] tracking-[0.2em] font-bold uppercase mb-0.5`}>
                                    <Icon className="h-3 w-3" />
                                    {config.title}
                                </div>
                                <h2 className="text-2xl font-black text-white tracking-tight uppercase leading-none mb-1">
                                    {seasonName || "Unknown Season"}
                                </h2>
                                <div className="text-xs text-zinc-400 font-mono flex items-center gap-3">
                                    {type === 'leaderboard_season_upcoming' && startAt && (
                                        <span>Starts: <span className="text-white font-bold">{formatDate(startAt)}</span></span>
                                    )}
                                    {type === 'leaderboard_season_started' && endAt && (
                                        <span>Ends: <span className="text-white font-bold">{formatDate(endAt)}</span></span>
                                    )}
                                    {type === 'leaderboard_season_ended' && (
                                        <span>Stats Finalized</span>
                                    )}
                                </div>
                            </div>

                            <div className={`border-[2px] ${config.stampColor} rounded px-2 py-0.5 font-black text-sm uppercase tracking-widest rotate-[-6deg] opacity-80 select-none`}>
                                {config.stamp}
                            </div>
                        </div>
                    )}

                    {/* Content: Mission Report (Compacted) */}
                    <div className="flex flex-col gap-2 mb-3">
                        {/* Summary Block - Hide for Rank Change (Visuals only) */}
                        {type !== 'leaderboard_rank_change' && (
                            <div className={`bg-white/5 p-2.5 rounded border border-white/5 w-full`}>
                                <p className="font-mono text-xs leading-relaxed text-zinc-300 italic">
                                    "{post.content}"
                                </p>
                            </div>
                        )}

                        {/* --- RENDER SPECIFIC CONTENT BASED ON TYPE --- */}

                        {type === 'death_log' && (
                            <>
                                {/* Stats Grid (Tighter) */}
                                <div className="grid grid-cols-4 gap-2 font-mono">
                                    {/* Time Survived */}
                                    <div className="p-2 bg-zinc-900/50 rounded border border-white/5">
                                        <div className="flex items-center gap-1.5 mb-1">
                                            <Clock className="h-3 w-3 text-blue-400" />
                                            <span className="text-[9px] text-zinc-500 uppercase tracking-widest leading-none">Survived For</span>
                                        </div>
                                        <div className="text-sm font-bold text-white flex items-baseline gap-1">
                                            {daysSurvived}<span className="text-[9px] text-white font-normal mr-1">d,</span>
                                            {hoursSurvived}<span className="text-[9px] text-white font-normal">h</span>
                                        </div>
                                    </div>

                                    {/* Zombie Kills */}
                                    <div className="p-2 bg-zinc-900/50 rounded border border-white/5">
                                        <div className="flex items-center gap-1.5 mb-1">
                                            <Skull className="h-3 w-3 text-red-500" />
                                            <span className="text-[9px] text-zinc-500 uppercase tracking-widest leading-none">Zombies Killed</span>
                                        </div>
                                        <div className="text-sm font-bold text-white flex items-baseline gap-1">
                                            {kills.toLocaleString()}
                                        </div>
                                    </div>

                                    {/* Bandit Kills */}
                                    <div className="p-2 bg-zinc-900/50 rounded border border-white/5">
                                        <div className="flex items-center gap-1.5 mb-1">
                                            <Crosshair className="h-3 w-3 text-orange-500" />
                                            <span className="text-[9px] text-zinc-500 uppercase tracking-widest leading-none">Bandits Killed</span>
                                        </div>
                                        <div className="text-sm font-bold text-white flex items-baseline gap-1">
                                            {banditKills.toLocaleString()}
                                        </div>
                                    </div>

                                    {/* Survivor Kills */}
                                    <div className="p-2 bg-zinc-900/50 rounded border border-white/5">
                                        <div className="flex items-center gap-1.5 mb-1">
                                            <User className="h-3 w-3 text-yellow-500" />
                                            <span className="text-[9px] text-zinc-500 uppercase tracking-widest leading-none">Survivors Killed</span>
                                        </div>
                                        <div className="text-sm font-bold text-white flex items-baseline gap-1">
                                            {survivorKills.toLocaleString()}
                                        </div>
                                    </div>
                                </div>

                                {/* Weapon Row (Compacted) */}
                                <div className="flex items-center gap-2 p-2 bg-zinc-900/50 rounded border border-white/5 h-8">
                                    <Heart className="h-3 w-3 text-pink-500 fill-pink-500" />
                                    <div className="flex items-center gap-2">
                                        <span className="text-[9px] text-zinc-500 uppercase tracking-widest leading-none">Favorite Weapon:</span>
                                        <span className="text-xs font-bold text-zinc-200">{weaponName}</span>
                                    </div>
                                </div>
                            </>
                        )}

                        {type === 'leaderboard_rank_change' && (
                            <div className="flex flex-col gap-3">
                                {/* HYPE HEADER: Rank Badge & Main Title */}
                                <div className="relative overflow-hidden rounded-lg bg-black/40 border border-white/5 p-4 flex items-center justify-between">
                                    {/* Background decorative glow */}
                                    <div className={`absolute top-0 right-0 w-32 h-32 bg-${config.theme}-500/10 blur-[40px] rounded-full -translate-y-1/2 translate-x-1/2`} />

                                    <div className="relative z-10 flex items-center gap-4">
                                        {/* Rank Badge (Leaderboard Style) */}
                                        {(() => {
                                            const rank = Number(surpassedRank)
                                            const badge = rank === 1 ? { icon: Trophy, color: "text-yellow-500", fill: "fill-yellow-500/20", bg: "bg-yellow-500/10", border: "border-yellow-500/20", shadow: "shadow-[0_0_20px_rgba(234,179,8,0.2)]" }
                                                : rank === 2 ? { icon: Medal, color: "text-zinc-300", fill: "fill-zinc-300/20", bg: "bg-zinc-500/10", border: "border-zinc-500/20", shadow: "shadow-[0_0_15px_rgba(255,255,255,0.1)]" }
                                                    : rank === 3 ? { icon: Medal, color: "text-orange-600", fill: "fill-orange-600/20", bg: "bg-orange-600/10", border: "border-orange-600/20", shadow: "shadow-[0_0_15px_rgba(234,88,12,0.15)]" }
                                                        : { icon: null, color: rank <= 10 ? "text-indigo-400" : "text-zinc-400", bg: rank <= 10 ? "bg-indigo-500/10" : "bg-white/5", border: rank <= 10 ? "border-indigo-500/20" : "border-white/10", shadow: "shadow-lg" }

                                            const BadgeIcon = badge.icon

                                            return (
                                                <div className={cn(
                                                    "w-14 h-14 flex items-center justify-center rounded-2xl border backdrop-blur-sm transition-transform hover:scale-105",
                                                    badge.bg, badge.border, badge.shadow
                                                )}>
                                                    {BadgeIcon ? (
                                                        <BadgeIcon className={cn("w-7 h-7", badge.color, badge.fill)} />
                                                    ) : (
                                                        <span className={cn("font-black text-2xl italic", badge.color)}>#{rank}</span>
                                                    )}
                                                </div>
                                            )
                                        })()}

                                        <div className="flex flex-col justify-center">
                                            <div className="text-sm font-medium text-zinc-400 leading-tight">
                                                <span className="text-white font-bold">{stats.winner_stats?.username}</span> surpassed <span className="text-white font-bold">{stats.loser_stats?.username || stats.surpassed_name || surpassedName}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Season Logo / Icon */}
                                    <div className="relative z-10">
                                        {seasonLogo ? (
                                            <img src={seasonLogo} className="h-12 w-12 object-contain drop-shadow-2xl opacity-90" />
                                        ) : (
                                            <config.icon className={`h-10 w-10 ${config.textColor} opacity-50`} />
                                        )}
                                    </div>
                                </div>

                                {/* HEAD TO HEAD BATTLEFIELD */}
                                {stats.winner_stats && stats.loser_stats && (
                                    <div className="bg-zinc-900/30 rounded border border-white/5 overflow-hidden">
                                        {/* Tug of War Bar */}
                                        <div className="flex h-1.5 w-full bg-black/50">
                                            <div
                                                className={`h-full bg-${config.theme}-500 shadow-[0_0_10px_rgba(168,85,247,0.5)]`}
                                                style={{ width: `${Math.min(100, Math.max(0, (stats.winner_stats.points || 50) / ((stats.winner_stats.points || 50) + (stats.loser_stats.points || 50)) * 100))}%` }}
                                            />
                                            <div className="h-full bg-zinc-700 flex-1" />
                                        </div>

                                        {/* Players Grid */}
                                        <div className="grid grid-cols-[1fr_auto_1fr] divide-x divide-white/5">
                                            {/* Winner Details (Removed Username Pill) */}
                                            <div className={`p-2 flex flex-col items-center gap-2 bg-gradient-to-b from-${config.theme}-900/10 to-transparent`}>
                                                <div className="relative">
                                                    <img src={stats.winner_stats.avatar_url} className={`w-10 h-10 rounded-full border-2 border-${config.theme}-500 shadow-lg`} />
                                                    <div className={`absolute -bottom-1 -right-1 bg-${config.theme}-500 text-[8px] font-black text-black px-1 rounded`}>WIN</div>
                                                </div>
                                                <div className="text-center">
                                                    <div className="text-xs font-bold text-white truncate max-w-[80px]">{stats.winner_stats.username}</div>
                                                    <div className={`text-[10px] ${config.textColor} font-mono font-bold mt-1`}>
                                                        {Math.round(stats.winner_stats.points || 0).toLocaleString()} PTS
                                                    </div>
                                                </div>
                                            </div>


                                            {/* VS Badge */}
                                            <div className="flex items-center justify-center px-1 bg-black/20">
                                                <div className="text-[10px] font-black text-zinc-600 -rotate-90 tracking-widest">VS</div>
                                            </div>

                                            {/* LOSER (Them) */}
                                            <div className="p-2 flex flex-col items-center gap-2">
                                                <div className="relative grayscale opacity-70">
                                                    <img src={stats.loser_stats.avatar_url} className="w-10 h-10 rounded-full border-2 border-zinc-700" />
                                                </div>
                                                <div className="text-center opacity-60">
                                                    <div className="text-xs font-bold text-zinc-300 truncate max-w-[80px]">{stats.loser_stats.username}</div>
                                                    <div className="text-[10px] text-zinc-500 font-mono font-bold mt-1">
                                                        {Math.round(stats.loser_stats.points || 0).toLocaleString()} PTS
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Detailed Stat Diff (Icons & Arrows) */}
                                        <div className="grid grid-cols-4 border-t border-white/5 divide-x divide-white/5 bg-black/20">
                                            {[
                                                { label: "Zombies", icon: Skull, val: (stats.winner_stats.kills_zombies || 0) - (stats.loser_stats.kills_zombies || 0), format: (n: any) => n.toLocaleString() },
                                                { label: "Bandits", icon: Crosshair, val: (stats.winner_stats.kills_bandits || 0) - (stats.loser_stats.kills_bandits || 0), format: (n: any) => n.toLocaleString() },
                                                { label: "Economy", icon: Coins, val: (stats.winner_stats.economy_earned || 0) - (stats.loser_stats.economy_earned || 0), format: (n: any) => `$${Math.round(n).toLocaleString()}` },
                                                { label: "Hours", icon: Clock, val: (stats.winner_stats.hours_survived || 0) - (stats.loser_stats.hours_survived || 0), format: (n: any) => `${Math.round(n)}h` }
                                            ].map((stat, i) => (
                                                <div key={i} className="flex flex-col items-center justify-center py-2 gap-1 group/stat">
                                                    <stat.icon className={`h-3 w-3 text-zinc-600 group-hover/stat:${config.textColor} transition-colors`} />
                                                    <div className="flex items-center gap-0.5">
                                                        {stat.val > 0 ? (
                                                            <ArrowUp className="h-2 w-2 text-emerald-500" />
                                                        ) : stat.val < 0 ? (
                                                            <ArrowDown className="h-2 w-2 text-red-500" />
                                                        ) : (
                                                            <Minus className="h-2 w-2 text-zinc-600" />
                                                        )}
                                                        <span className={cn(
                                                            "text-[9px] font-mono font-bold",
                                                            stat.val > 0 ? "text-emerald-400" : stat.val < 0 ? "text-red-400" : "text-zinc-600"
                                                        )}>
                                                            {stat.format(Math.abs(stat.val))}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                    </div>

                    {/* Footer Actions */}
                    {!hideActions && (
                        type === 'leaderboard_rank_change' ? (
                            // Distributed Footer (Rank Updates) - Like Normal Post Card
                            <div className="flex items-center gap-1 pt-3 border-t border-white/10 mt-2">
                                {/* Like Button */}
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className={cn(
                                        "flex-1 h-9 gap-2 font-mono text-xs uppercase transition-all active:scale-95",
                                        (userHasLiked !== undefined ? userHasLiked : post.user_has_liked)
                                            ? currentThemeStyle.active
                                            : "text-zinc-400 hover:text-white hover:bg-white/5"
                                    )}
                                    onClick={() => onLike?.(post.id)}
                                >
                                    <Heart
                                        key={`log-like-${(userHasLiked !== undefined ? userHasLiked : post.user_has_liked)}`}
                                        className={cn("h-4 w-4 transition-colors", (userHasLiked !== undefined ? userHasLiked : post.user_has_liked) && `${currentThemeStyle.icon} animate-in zoom-in duration-300`)}
                                    />
                                    {(likes !== undefined ? likes : (post.likes || 0)) > 0 ? (likes !== undefined ? likes : (post.likes || 0)) : "Like"}
                                </Button>

                                {/* Comment Button */}
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="flex-1 h-9 gap-2 font-mono text-xs uppercase text-zinc-400 hover:text-white hover:bg-white/5 transition-all"
                                    onClick={onComment}
                                >
                                    <MessageSquare className="h-4 w-4" />
                                    {(comments !== undefined ? comments : (post.stats?.comments || 0)) > 0 ? (comments !== undefined ? comments : (post.stats?.comments || 0)) : "Comment"}
                                </Button>

                                {/* Share Button */}
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="flex-1 h-9 gap-2 font-mono text-xs uppercase text-zinc-400 hover:text-white hover:bg-white/5 transition-all"
                                    onClick={onShare}
                                >
                                    <Share2 className="h-4 w-4" />
                                    Share
                                </Button>
                            </div>
                        ) : (
                            // Minimalist Footer (Death / Season)
                            <div className={`flex items-center justify-between pt-2 border-t border-dashed ${config.theme === 'red' ? 'border-red-900/30' : 'border-white/10'}`}>
                                <div className="flex items-center gap-2">
                                    <span className="text-[9px] text-zinc-600 font-mono uppercase">
                                        {type === 'death_log' ? "Respects Paid:" : "Reactions:"}
                                    </span>
                                    <span className="text-xs font-bold text-white font-mono">{likes !== undefined ? likes : (post.likes || 0)}</span>
                                </div>

                                <div className="flex items-center gap-1">
                                    {type === 'death_log' ? (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            className={cn(
                                                "h-6 px-2 gap-1.5 font-mono text-[10px] uppercase transition-all active:scale-95",
                                                (userHasLiked !== undefined ? userHasLiked : post.user_has_liked)
                                                    ? currentThemeStyle.active
                                                    : currentThemeStyle.inactive
                                            )}
                                            onClick={() => onLike?.(post.id)}
                                        >
                                            <Flame
                                                key={`death-like-${(userHasLiked !== undefined ? userHasLiked : post.user_has_liked)}`}
                                                className={cn("h-3 w-3", (userHasLiked !== undefined ? userHasLiked : post.user_has_liked) && `${currentThemeStyle.icon} animate-in zoom-in duration-300`)}
                                            />
                                            {(userHasLiked !== undefined ? userHasLiked : post.user_has_liked) ? "Respected" : "Pay Respects"}
                                        </Button>
                                    ) : (
                                        <>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className={cn(
                                                    "h-6 px-2 gap-1.5 font-mono text-[10px] uppercase transition-all active:scale-95",
                                                    (userHasLiked !== undefined ? userHasLiked : post.user_has_liked)
                                                        ? currentThemeStyle.active
                                                        : currentThemeStyle.inactive
                                                )}
                                                onClick={() => onLike?.(post.id)}
                                            >
                                                <Heart
                                                    key={`season-like-${(userHasLiked !== undefined ? userHasLiked : post.user_has_liked)}`}
                                                    className={cn("h-3 w-3 transition-colors", (userHasLiked !== undefined ? userHasLiked : post.user_has_liked) && `${currentThemeStyle.icon} animate-in zoom-in duration-300`)}
                                                />
                                                {(userHasLiked !== undefined ? userHasLiked : post.user_has_liked) ? "Liked" : "Like"}
                                            </Button>

                                            {/* Comment & Share - Hide for Season Updates */}
                                            {!type.startsWith('leaderboard_season') && (
                                                <>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className={cn("h-6 px-2 gap-1.5 font-mono text-[10px] uppercase transition-all hover:bg-white/5 text-zinc-400 hover:text-white")}
                                                        onClick={onComment}
                                                    >
                                                        <MessageSquare className="h-3 w-3" />
                                                        {comments !== undefined ? comments : (post.stats?.comments || 0)}
                                                    </Button>

                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className={cn("h-6 px-2 gap-1.5 font-mono text-[10px] uppercase transition-all hover:bg-white/5 text-zinc-400 hover:text-white")}
                                                        onClick={onShare}
                                                    >
                                                        <Share2 className="h-3 w-3" />
                                                        Share
                                                    </Button>
                                                </>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                        )
                    )}

                </div>

                {/* Caution/Hazard Striping (Bottom) */}
                <div className={`h-1.5 w-full bg-repeating-linear-gradient-45 ${config.stripeColor} to-transparent from-[10px] via-[20px] to-[20px] rounded-b-xl opacity-50`} />
            </Card>
        </motion.div >
    )
}
