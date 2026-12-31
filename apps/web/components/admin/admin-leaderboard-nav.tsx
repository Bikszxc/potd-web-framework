"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { cn } from "@/lib/utils"
import { CalendarDays, Settings2 } from "lucide-react"

export function AdminLeaderboardNav() {
    const searchParams = useSearchParams()
    const activeTab = searchParams.get("tab") || "seasons"

    const tabs = [
        {
            id: "seasons",
            label: "Manage Seasons",
            icon: CalendarDays,
            description: "Schedule & Archives"
        },
        {
            id: "config",
            label: "Configuration",
            icon: Settings2,
            description: "Scoring & Blacklist"
        }
    ]

    return (
        <div className="flex gap-2 mb-8 bg-black/20 p-1 rounded-xl border border-white/5 w-fit">
            {tabs.map((tab) => {
                const isActive = activeTab === tab.id
                const Icon = tab.icon

                return (
                    <Link
                        key={tab.id}
                        href={`/admin/seasons/leaderboards?tab=${tab.id}`}
                        className={cn(
                            "flex items-center gap-3 px-4 py-2.5 rounded-lg transition-all duration-200 border border-transparent",
                            isActive
                                ? "bg-primary/20 border-primary/20 text-primary shadow-[0_0_15px_rgba(var(--primary-rgb),0.1)]"
                                : "hover:bg-white/5 text-zinc-400 hover:text-zinc-200"
                        )}
                    >
                        <Icon className={cn("w-4 h-4", isActive ? "text-primary" : "text-zinc-500")} />
                        <div className="flex flex-col text-left">
                            <span className="text-sm font-bold leading-none">{tab.label}</span>
                            {/*<span className="text-[10px] opacity-60 font-mono mt-0.5">{tab.description}</span>*/}
                        </div>
                    </Link>
                )
            })}
        </div>
    )
}
