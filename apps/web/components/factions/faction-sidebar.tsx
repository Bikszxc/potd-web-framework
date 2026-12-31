"use client"

import { useRef, useState, useLayoutEffect } from "react"
import { GamerCard, GamerHeader } from "@/components/ui/gamer-ui"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Users, Crown, Shield, Target, Skull, Crosshair, Coins, Clock, Trophy, Medal } from "lucide-react"
import Link from "next/link"
import { cn } from "@/lib/utils"

interface FactionSidebarProps {
    faction: any
    members: any[]
    allTimeStats?: {
        rank: number
        score: number
        zombieKills: number
        banditKills: number
        economy: number
        survivalHours: number
    }
    seasonStats?: {
        rank: number
        score: number
        name: string
        zombieKills: number
        banditKills: number
        economy: number
        survivalHours: number
    }
}

export function FactionSidebar({ faction, members, allTimeStats, seasonStats }: FactionSidebarProps) {
    const sidebarRef = useRef<HTMLDivElement>(null)
    const [stickyStyle, setStickyStyle] = useState<React.CSSProperties>({})

    useLayoutEffect(() => {
        const updateSticky = () => {
            if (!sidebarRef.current) return
            const sidebarHeight = sidebarRef.current.offsetHeight
            const viewportHeight = window.innerHeight

            const HEADER_OFFSET = 18
            const BOTTOM_BUMPER = 32

            const calculatedTop = Math.min(
                HEADER_OFFSET,
                viewportHeight - sidebarHeight - BOTTOM_BUMPER
            )

            setStickyStyle({
                position: 'sticky',
                top: `${calculatedTop}px`,
            })
        }

        const observer = new ResizeObserver(updateSticky)
        if (sidebarRef.current) observer.observe(sidebarRef.current)
        window.addEventListener('scroll', updateSticky)
        window.addEventListener('resize', updateSticky)
        updateSticky()

        return () => {
            observer.disconnect()
            window.removeEventListener('scroll', updateSticky)
            window.removeEventListener('resize', updateSticky)
        }
    }, [])

    const officers = members?.filter((m: any) => m.role === 'owner' || m.role === 'moderator') || []


    // Weights for point calculation
    const weights = {
        zombie: 5,
        bandit: 10,
        time: 1,
        economy: 0.5
    }

    const getRankBadgeObj = (rank: number) => {
        if (rank === 1) return { icon: Trophy, color: "text-yellow-500", fill: "fill-yellow-500/20", bg: "bg-yellow-500/10", border: "border-yellow-500/20" }
        if (rank === 2) return { icon: Medal, color: "text-zinc-300", fill: "fill-zinc-300/20", bg: "bg-zinc-500/10", border: "border-zinc-500/20" }
        if (rank === 3) return { icon: Medal, color: "text-orange-600", fill: "fill-orange-600/20", bg: "bg-orange-600/10", border: "border-orange-600/20" }
        return { icon: null, color: rank <= 10 ? "text-indigo-400" : "text-zinc-500", bg: rank <= 10 ? "bg-indigo-500/10" : "bg-white/5", border: rank <= 10 ? "border-indigo-500/20" : "border-white/10" }
    }

    const StatPill = ({ icon: Icon, value, points, colorClass, label, borderColor, bgColor }: any) => (
        <div className={cn("flex items-center justify-between p-2 rounded-lg border transition-colors", borderColor, bgColor)}>
            <div className="flex items-center gap-2">
                <Icon className={cn("w-4 h-4", colorClass)} />
                <span className="text-xs font-medium text-zinc-400 uppercase tracking-tight">{label}</span>
            </div>
            <div className="flex flex-col items-end">
                <span className={cn("font-mono text-sm font-bold leading-none", colorClass.replace('text-', 'text-').replace('500', '200'))}>
                    {value}
                </span>
                <span className={cn("text-[10px] font-mono leading-none mt-0.5 opacity-60", colorClass)}>
                    +{points.toLocaleString()} pts
                </span>
            </div>
        </div>
    )

    const renderStats = (stats: any, title: string, isSeason: boolean = false) => {
        if (!stats) return null

        const pts_zombie = (stats.zombieKills || 0) * weights.zombie
        const pts_bandit = (stats.banditKills || 0) * weights.bandit
        const pts_time = Math.floor(stats.survivalHours || 0) * weights.time
        const pts_economy = Math.floor(Number(stats.economy || 0)) * weights.economy

        const badge = getRankBadgeObj(stats.rank)
        const BadgeIcon = badge.icon

        return (
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <span className={cn("text-xs font-bold uppercase tracking-wider", isSeason ? "text-primary" : "text-zinc-400")}>
                        {title}
                    </span>
                </div>

                <div className="grid grid-cols-1 gap-2">
                    <div className={cn(
                        "p-3 rounded-lg border mb-2 flex items-center justify-between",
                        isSeason ? "bg-primary/5 border-primary/10" : "bg-white/5 border-white/5"
                    )}>
                        <div className="flex flex-col">
                            <span className={cn("text-[10px] uppercase", isSeason ? "text-primary/70" : "text-zinc-500")}>
                                Total Score
                            </span>
                            <span className={cn("text-xl font-mono font-bold", isSeason ? "text-primary" : "text-white")}>
                                {Math.floor(stats.score || 0).toLocaleString()}
                            </span>
                        </div>

                        {/* Rank Badge */}
                        <div className={cn(
                            "w-10 h-10 flex items-center justify-center rounded-lg border backdrop-blur-sm shadow-sm",
                            badge.bg, badge.border
                        )}>
                            {BadgeIcon ? (
                                <BadgeIcon className={cn("w-5 h-5", badge.color, badge.fill)} />
                            ) : (
                                <span className={cn("font-black text-lg italic", badge.color)}>#{stats.rank}</span>
                            )}
                        </div>
                    </div>

                    <StatPill
                        icon={Skull}
                        value={stats.zombieKills?.toLocaleString() || "0"}
                        points={pts_zombie}
                        colorClass="text-red-500"
                        label="Zombies"
                        bgColor="bg-red-950/20"
                        borderColor="border-red-500/10"
                    />
                    <StatPill
                        icon={Crosshair}
                        value={stats.banditKills?.toLocaleString() || "0"}
                        points={pts_bandit}
                        colorClass="text-orange-500"
                        label="Bandits"
                        bgColor="bg-orange-950/20"
                        borderColor="border-orange-500/10"
                    />
                    <StatPill
                        icon={Coins}
                        value={`$${Number(stats.economy || 0).toLocaleString()}`}
                        points={pts_economy}
                        colorClass="text-yellow-500"
                        label="Economy"
                        bgColor="bg-yellow-950/20"
                        borderColor="border-yellow-500/10"
                    />
                    <StatPill
                        icon={Clock}
                        value={`${Math.floor(stats.survivalHours || 0)}h`}
                        points={pts_time}
                        colorClass="text-emerald-500"
                        label="Survival"
                        bgColor="bg-emerald-950/20"
                        borderColor="border-emerald-500/10"
                    />
                </div>
            </div>
        )
    }

    return (
        <div
            ref={sidebarRef}
            style={stickyStyle}
            className="space-y-6 self-start relative"
        >
            {/* Command Structure */}
            <GamerCard delay={0} className="p-6">
                <GamerHeader title="Command" icon={<Crown className="h-5 w-5 text-primary" />} subtitle="Leadership" />
                <div className="space-y-4">
                    {officers.map((officer: any) => (
                        <Link key={officer.username} href={`/${officer.pz_username || officer.username}`} className="group block">
                            <div className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 transition-colors border border-transparent hover:border-white/5">
                                <Avatar className="h-8 w-8 border border-white/10 group-hover:border-primary/50 transition-colors">
                                    <AvatarImage src={officer.avatar_url} />
                                    <AvatarFallback>{officer.username[0]}</AvatarFallback>
                                </Avatar>
                                <div className="overflow-hidden flex-1">
                                    <div className="flex items-center gap-2">
                                        <div className="text-sm font-bold text-white truncate group-hover:text-primary transition-colors">
                                            {officer.character_name}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        {officer.role === 'owner' ? (
                                            <Crown className="h-3 w-3 text-yellow-500" />
                                        ) : (
                                            <Shield className="h-3 w-3 text-blue-400" />
                                        )}
                                        <div className="text-[10px] text-zinc-500 uppercase tracking-wider font-mono">
                                            {officer.role}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </Link>
                    ))}
                    {officers.length === 0 && (
                        <div className="text-center py-4 text-zinc-500 text-xs italic">
                            No leadership data available.
                        </div>
                    )}
                </div>
            </GamerCard>

            {/* Performance Stats */}
            <GamerCard delay={1} className="p-6">
                <GamerHeader title="Performance" icon={<Target className="h-5 w-5 text-primary" />} subtitle="Faction Metrics" />

                <div className="space-y-8">
                    {/* All Time */}
                    {renderStats(allTimeStats, "All Time", false)}

                    {/* Current Season */}
                    {seasonStats && (
                        <>
                            <div className="h-px bg-white/10" />
                            {renderStats(seasonStats, seasonStats.name || "Seasons", true)}
                        </>
                    )}
                </div>
            </GamerCard>

            {/* Members Summary */}
            <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-white/5 border border-white/5">
                <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-zinc-400" />
                    <span className="text-sm font-medium text-zinc-400">Total Operatives</span>
                </div>
                <span className="text-sm font-bold text-white font-mono">{members?.length || 0}</span>
            </div>

        </div>
    )
}
