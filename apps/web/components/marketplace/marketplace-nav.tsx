"use client"

import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { cn } from "@/lib/utils"
// @ts-ignore
import { motion } from "framer-motion"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"

const NAV_ITEMS = [
    { label: "Browse", value: "all" },
]

const SORT_OPTIONS = [
    { label: "Recently Added", value: "recently_added" },
    { label: "Price: Low to High", value: "price_asc" },
    { label: "Price: High to Low", value: "price_desc" },
    { label: "Popularity", value: "popularity" },
]

export function MarketplaceNav() {
    const searchParams = useSearchParams()
    const router = useRouter()

    const currentTab = searchParams.get("tab") || "all"
    const currentSort = searchParams.get("sort") || "recently_added"

    const handleSortChange = (value: string) => {
        const params = new URLSearchParams(searchParams.toString())
        params.set("sort", value)
        router.push(`?${params.toString()}`)
    }

    return (
        <div className="flex flex-col md:flex-row gap-4 items-center space-x-4">
            {/* Tabs */}
            <div className="flex-1 flex items-center p-1 rounded-xl bg-card/40 border border-white/5 backdrop-blur-md w-full overflow-x-auto no-scrollbar">
                {NAV_ITEMS.map((item) => {
                    const isActive = item.value === currentTab
                    return (
                        <Link
                            key={item.value}
                            href={`?tab=${item.value}&sort=${currentSort}`}
                            className={cn(
                                "relative flex-1 px-4 py-2 text-sm font-bold uppercase tracking-wider text-center transition-colors z-10 whitespace-nowrap",
                                isActive ? "text-white" : "text-zinc-500 hover:text-zinc-300"
                            )}
                        >
                            {isActive && (
                                <motion.div
                                    layoutId="activeTabMarketplace"
                                    className="absolute inset-0 bg-white/10 rounded-lg shadow-[0_0_10px_rgba(255,255,255,0.1)] border border-white/10"
                                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                                />
                            )}
                            <span className="relative z-10">{item.label}</span>
                        </Link>
                    )
                })}
            </div>

            {/* Sort Dropdown */}
            <div className="md:w-88">
                <Select value={currentSort} onValueChange={handleSortChange}>
                    <SelectTrigger className="w-full bg-card/40 border-white/5 backdrop-blur-md rounded-xl px-4 font-bold text-zinc-400 hover:text-white transition-colors focus:ring-0 focus:ring-offset-0">
                        <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent className="bg-gray-900 border-gray-800">
                        {SORT_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value} className="focus:bg-gray-700 cursor-pointer">
                                {option.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </div>
        </div>
    )
}
