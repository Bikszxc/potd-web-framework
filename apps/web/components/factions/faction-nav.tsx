"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { cn } from "@/lib/utils"

const NAV_ITEMS = [
    { label: "Transmissions", value: "feed" },
    { label: "Roster", value: "members" },
]

export function FactionNav() {
    const searchParams = useSearchParams()
    const currentTab = searchParams.get("tab") || "feed"

    // Using simple motion for the active indicator
    const { motion } = require("framer-motion")

    return (
        <div className="flex items-center p-1 rounded-xl bg-card/40 border border-white/5 backdrop-blur-md mb-6 w-full max-w-full overflow-x-auto no-scrollbar">
            {NAV_ITEMS.map((item) => {
                const isActive = item.value === currentTab
                return (
                    <Link
                        key={item.value}
                        href={`?tab=${item.value}`}
                        className={cn(
                            "relative flex-1 px-4 py-2 text-sm font-bold uppercase tracking-wider text-center transition-colors z-10",
                            isActive ? "text-white" : "text-zinc-500 hover:text-zinc-300"
                        )}
                        scroll={false} // Prevent scroll to top on tab change
                    >
                        {isActive && (
                            <motion.div
                                layoutId="activeTabFaction"
                                className="absolute inset-0 bg-white/10 rounded-lg shadow-[0_0_10px_rgba(255,255,255,0.1)] border border-white/10"
                                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                            />
                        )}
                        <span className="relative z-10">{item.label}</span>
                    </Link>
                )
            })}
        </div>
    )
}
