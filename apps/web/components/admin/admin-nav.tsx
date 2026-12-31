"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
// Using simple motion for the active indicator which should be installed in the project
import { motion } from "framer-motion"
import { ChevronLeft } from "lucide-react"

const NAV_ITEMS = [
    { label: "Overview", href: "/admin" },
    { label: "Users", href: "/admin/users" },
    { label: "Seasons", href: "/admin/seasons/pineapple-pass" },
    { label: "Tebex", href: "/admin/tebex" },
    { label: "Cosmetics", href: "/admin/marketplace" },
    { label: "System", href: "/admin/system" },
]

const SEASONS_NAV_ITEMS = [
    { label: "Pineapple Pass", href: "/admin/seasons/pineapple-pass" },
    { label: "Leaderboards", href: "/admin/seasons/leaderboards" },
]

export function AdminNav() {
    const pathname = usePathname()

    const isSeasonsRoute = pathname.startsWith("/admin/seasons")
    const activeNavItems = isSeasonsRoute ? SEASONS_NAV_ITEMS : NAV_ITEMS

    return (
        <div className="flex items-center p-1 rounded-xl bg-card/40 border border-white/5 backdrop-blur-md mb-6 w-full max-w-full overflow-x-auto no-scrollbar gap-2">
            {isSeasonsRoute && (
                <Link
                    href="/admin"
                    className="flex items-center justify-center p-2 text-zinc-500 hover:text-white transition-colors rounded-lg hover:bg-white/5"
                >
                    <ChevronLeft className="h-5 w-5" />
                </Link>
            )}
            {activeNavItems.map((item) => {
                // Exact match for root /admin, startsWith for sub-routes
                const isActive = item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname.startsWith(item.href)

                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                            "relative flex-1 px-4 py-2 text-sm font-bold uppercase tracking-wider text-center transition-colors z-10",
                            isActive ? "text-white" : "text-zinc-500 hover:text-zinc-300"
                        )}
                    >
                        {isActive && (
                            <motion.div
                                layoutId="activeAdminTab"
                                className="absolute inset-0 bg-red-500/10 rounded-lg shadow-[0_0_10px_rgba(239,68,68,0.2)] border border-red-500/20"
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
