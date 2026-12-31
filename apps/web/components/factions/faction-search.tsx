"use client"

import { Input } from "@/components/ui/input"
import { Search } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { motion } from "framer-motion"

export function FactionSearch() {
    const searchParams = useSearchParams()
    const router = useRouter()
    const initialQuery = searchParams.get("q") || ""
    const [searchTerm, setSearchTerm] = useState(initialQuery)

    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            const currentQ = searchParams.get("q") || ""
            if (currentQ === searchTerm) return

            const params = new URLSearchParams(searchParams)
            if (searchTerm) {
                params.set("q", searchTerm)
            } else {
                params.delete("q")
            }
            router.replace(`/factions?${params.toString()}`)
        }, 300)

        return () => clearTimeout(delayDebounceFn)
    }, [searchTerm, router, searchParams])

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="p-1 rounded-xl bg-zinc-950/50 border border-white/10 backdrop-blur-md flex items-center shadow-[0_0_20px_-10px_rgba(99,102,241,0.2)] focus-within:border-indigo-500/50 focus-within:shadow-[0_0_20px_-5px_rgba(99,102,241,0.4)] transition-all duration-300"
        >
            <div className="relative flex-1 group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-zinc-500 group-focus-within:text-indigo-400 transition-colors">
                    <Search className="h-5 w-5" />
                </div>
                <Input
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search by faction name or identifier..."
                    className="pl-11 h-12 bg-transparent border-none text-base focus-visible:ring-0 placeholder:text-zinc-600 text-zinc-100 font-medium"
                />
            </div>

            {/* Visual Flair: "SEARCH" Label or Keybinding Hint */}
            <div className="pr-2 hidden sm:block">
                {/* Label removed per user request */}
            </div>
        </motion.div>
    )
}
