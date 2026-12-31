"use client"

import { useRef, useState, useLayoutEffect } from "react"
import { GamerCard } from "@/components/ui/gamer-ui"
import { Skull, Crosshair, Clock, Coins, Globe, Activity } from "lucide-react"
import { motion } from "framer-motion"

interface LeaderboardSidebarProps {
    stats: {
        total_zombies: number
        total_bandits: number
        total_economy: number
        total_hours: number
    } | null
    weights?: any
}

export function LeaderboardSidebar({ stats, weights }: LeaderboardSidebarProps) {
    const sidebarRef = useRef<HTMLDivElement>(null)
    const [stickyStyle, setStickyStyle] = useState<React.CSSProperties>({})

    useLayoutEffect(() => {
        const updateSticky = () => {
            if (!sidebarRef.current) return
            const sidebarHeight = sidebarRef.current.offsetHeight
            const viewportHeight = window.innerHeight

            const HEADER_OFFSET = 120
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

    if (!stats) return null

    return (
        <div className="h-full w-full">
            <div ref={sidebarRef} style={stickyStyle} className="space-y-6">

                {/* Scoring Matrix */}
                <GamerCard className="p-6">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-500">
                            <Activity className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-white leading-none">Scoring Matrix</h3>
                            <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-1">Leaderboard Point Values</p>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <div className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/5 hover:bg-white/10 transition-colors">
                            <div className="flex items-center gap-3">
                                <Skull className="w-4 h-4 text-red-500" />
                                <span className="text-xs font-bold text-zinc-300 uppercase tracking-wide">Zombie Kill</span>
                            </div>
                            <span className="text-sm font-black text-white font-mono">+{Number(weights?.zombie_kills || 5)} PTS</span>
                        </div>

                        <div className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/5 hover:bg-white/10 transition-colors">
                            <div className="flex items-center gap-3">
                                <Crosshair className="w-4 h-4 text-orange-500" />
                                <span className="text-xs font-bold text-zinc-300 uppercase tracking-wide">Bandit Kill</span>
                            </div>
                            <span className="text-sm font-black text-white font-mono">+{Number(weights?.bandit_kills || 10)} PTS</span>
                        </div>

                        <div className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/5 hover:bg-white/10 transition-colors">
                            <div className="flex items-center gap-3">
                                <Clock className="w-4 h-4 text-emerald-500" />
                                <span className="text-xs font-bold text-zinc-300 uppercase tracking-wide">Survival Hour</span>
                            </div>
                            <span className="text-sm font-black text-white font-mono">+{Number(weights?.survival_hours || 1)} PTS</span>
                        </div>

                        <div className="flex items-center justify-between p-3 rounded-lg bg-white/5 border border-white/5 hover:bg-white/10 transition-colors">
                            <div className="flex items-center gap-3">
                                <Coins className="w-4 h-4 text-yellow-500" />
                                <span className="text-xs font-bold text-zinc-300 uppercase tracking-wide">Economy</span>
                            </div>
                            <div className="flex flex-col items-end">
                                <span className="text-sm font-black text-white font-mono">+{Number(weights?.economy || 0.5)} PTS</span>
                            </div>
                        </div>
                    </div>
                </GamerCard>

                <GamerCard className="p-6">
                    {/* Header */}
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-500">
                            <Globe className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-white leading-none">Global Intel</h3>
                            <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-1">Server Wide Aggregate</p>
                        </div>
                    </div>

                    <div className="divide-y divide-white/5">
                        {/* Zombies */}
                        <div className="flex items-center justify-between group py-3">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded bg-red-500/10 group-hover:bg-red-500/20 transition-colors">
                                    <Skull className="h-5 w-5 text-red-500" />
                                </div>
                                <div>
                                    <div className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold">Zombies Killed</div>
                                    <div className="text-xl font-black text-white leading-none mt-0.5">{stats.total_zombies.toLocaleString()}</div>
                                </div>
                            </div>
                        </div>

                        {/* Bandits */}
                        <div className="flex items-center justify-between group py-3">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded bg-orange-500/10 group-hover:bg-orange-500/20 transition-colors">
                                    <Crosshair className="h-5 w-5 text-orange-500" />
                                </div>
                                <div>
                                    <div className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold">Bandits Killed</div>
                                    <div className="text-xl font-black text-white leading-none mt-0.5">{stats.total_bandits.toLocaleString()}</div>
                                </div>
                            </div>
                        </div>

                        {/* Economy */}
                        <div className="flex items-center justify-between group py-3">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded bg-yellow-500/10 group-hover:bg-yellow-500/20 transition-colors">
                                    <Coins className="h-5 w-5 text-yellow-500" />
                                </div>
                                <div>
                                    <div className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold">Circulating Economy</div>
                                    <div className="text-xl font-black text-white leading-none mt-0.5">${Number(stats.total_economy).toLocaleString()}</div>
                                </div>
                            </div>
                        </div>

                        {/* Time */}
                        <div className="flex items-center justify-between group py-3">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded bg-emerald-500/10 group-hover:bg-emerald-500/20 transition-colors">
                                    <Clock className="h-5 w-5 text-emerald-500" />
                                </div>
                                <div>
                                    <div className="text-[10px] text-zinc-500 uppercase tracking-wider font-bold">Total Survival Time</div>
                                    <div className="flex items-baseline gap-1 mt-0.5">
                                        <span className="text-xl font-black text-white leading-none">{Math.floor(stats.total_hours).toLocaleString()}</span>
                                        <span className="text-xs font-bold text-white">hrs</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </GamerCard>

            </div>
        </div>
    )
}
