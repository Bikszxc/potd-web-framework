"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { cn } from "@/lib/utils"
// @ts-ignore
import { motion } from "framer-motion"
import { Trophy, Coins, Users } from "lucide-react"

const NAV_ITEMS = [
    { id: 'overall', label: 'Overall', icon: Trophy, href: '/leaderboards' },
    // Temporarily hidden, logic kept intact
    // { id: 'earners', label: 'Top Earners', icon: Coins, href: '/leaderboards?category=earners' },
    { id: 'factions', label: 'Top Factions', icon: Users, href: '/leaderboards?category=factions' },
]

export function LeaderboardNav() {
    const searchParams = useSearchParams()
    const currentCategory = searchParams.get('category') || 'overall'

    return (
        <div className="flex items-center p-1 rounded-xl bg-card/40 border border-white/5 backdrop-blur-md mb-8 w-full max-w-full overflow-x-auto no-scrollbar">
            {NAV_ITEMS.map((item) => {
                const isActive = item.id === currentCategory

                return (
                    <Link
                        key={item.id}
                        href={item.href}
                        className={cn(
                            "relative flex-1 flex items-center justify-center gap-2 px-4 py-2 text-sm font-bold uppercase tracking-wider text-center transition-colors z-10",
                            isActive ? "text-white" : "text-zinc-500 hover:text-zinc-300"
                        )}
                    >
                        {isActive && (
                            <motion.div
                                layoutId="activeLeaderboardTab"
                                className="absolute inset-0 bg-white/10 rounded-lg shadow-[0_0_10px_rgba(255,255,255,0.1)] border border-white/10"
                                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                            />
                        )}
                        <span className="relative z-10 flex items-center gap-2">
                            <item.icon className="w-4 h-4" />
                            {item.label}
                        </span>
                    </Link>
                )
            })}
        </div>
    )
}
