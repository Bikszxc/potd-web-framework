"use client"

import Link from "next/link"
import { motion } from "framer-motion"
import { Users, Crown, Shield, Activity } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { FactionOverview } from "@/types/factions"
import { cn } from "@/lib/utils"
import { GamerBadge } from "@/components/ui/gamer-ui"

interface FactionCardProps {
    faction: FactionOverview
    index: number
}

export function FactionCard({ faction, index }: FactionCardProps) {
    // Use tag if available, otherwise slugify name for URL
    const identifier = faction.tag || faction.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')

    return (
        <Link href={`/factions/${identifier}`} className="block h-full">
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className="group relative h-full overflow-hidden rounded-xl border border-white/5 bg-zinc-950/40 backdrop-blur-sm transition-all duration-500 hover:border-indigo-500/50 hover:bg-zinc-900/80 hover:shadow-[0_0_30px_-5px_rgba(99,102,241,0.15)]"
            >
                {/* Cyberpunk Grid Background Texture (Subtle) */}
                <div className="absolute inset-0 opacity-[0.015] z-0 pointer-events-none group-hover:opacity-[0.03] transition-opacity"
                    style={{ backgroundImage: `linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)`, backgroundSize: '24px 24px' }}
                />

                {/* Top Banner / Cover */}
                <div className="relative h-28 w-full overflow-hidden">
                    {/* Gradient Overlay for Text Readability */}
                    <div className="absolute inset-0 z-10 bg-gradient-to-t from-zinc-950 via-zinc-950/50 to-transparent" />

                    {faction.cover_url ? (
                        <img src={faction.cover_url} alt="cover" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105 opacity-60 group-hover:opacity-80" />
                    ) : (
                        <div className="h-full w-full bg-gradient-to-br from-indigo-900/20 to-zinc-900 opacity-50" />
                    )}

                    {/* Floating Status or Tag */}
                    <div className="absolute top-3 right-3 z-20">
                        {faction.is_active ? (
                            <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-bold text-emerald-400 uppercase tracking-wider backdrop-blur-md">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_currentColor]" />
                                Active
                            </span>
                        ) : (
                            <span className="px-2 py-0.5 rounded-full bg-zinc-500/10 border border-zinc-500/20 text-[10px] font-bold text-zinc-500 uppercase tracking-wider backdrop-blur-md">
                                Inactive
                            </span>
                        )}
                    </div>
                </div>

                <div className="relative z-20 px-5 pb-5 -mt-10 flex flex-col h-[calc(100%-7rem)]">
                    {/* Header: Avatar & Title */}
                    <div className="flex items-end justify-between mb-3">
                        <motion.div whileHover={{ scale: 1.05 }} className="relative">
                            <Avatar className="h-16 w-16 border-2 border-zinc-950 shadow-2xl ring-2 ring-white/5 group-hover:ring-indigo-500/50 transition-all rounded-xl">
                                <AvatarImage src={faction.image_url || "/placeholder-faction.png"} className="object-cover rounded-xl" />
                                <AvatarFallback className="text-xl font-bold bg-zinc-900 text-zinc-500 rounded-xl">
                                    {faction.tag?.[0] || faction.name[0]}
                                </AvatarFallback>
                            </Avatar>
                            {/* Verified/Owner Icon could go here */}
                        </motion.div>

                        {faction.tag && (
                            <div className="mb-1">
                                <span className="text-4xl font-black text-white/5 group-hover:text-indigo-500/10 transition-colors select-none font-mono tracking-tighter">
                                    {faction.tag}
                                </span>
                            </div>
                        )}
                    </div>

                    <div className="flex-1">
                        <h3 className="font-bold text-lg text-zinc-100 group-hover:text-indigo-300 transition-colors line-clamp-1 leading-tight" title={faction.name}>
                            {faction.name}
                        </h3>

                        {/* Owner Info */}
                        <div className="mt-2"> {/* Increased margin top slightly for spacing */}
                            <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-amber-500/10 border border-amber-500/20 text-amber-500">
                                <Crown className="h-3 w-3" />
                                <span className="text-xs font-bold uppercase tracking-wide truncate max-w-[150px]">
                                    {faction.owner_username || "Unknown"}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Footer: Stats Grid */}
                    <div className="mt-5 grid grid-cols-2 gap-2">
                        <div className="flex flex-col p-2 rounded bg-white/5 border border-white/5 group-hover:border-white/10 transition-colors">
                            <div className="flex items-center gap-1.5 text-zinc-500 text-[10px] uppercase font-bold tracking-wider mb-0.5">
                                <Users className="h-3 w-3" />
                                <span>Members</span>
                            </div>
                            <span className="text-lg font-black text-white leading-none">{faction.member_count}</span>
                        </div>

                        <div className="flex flex-col p-2 rounded bg-white/5 border border-white/5 group-hover:border-white/10 transition-colors">
                            <div className="flex items-center gap-1.5 text-zinc-500 text-[10px] uppercase font-bold tracking-wider mb-0.5">
                                <Activity className="h-3 w-3" />
                                <span>Rating</span>
                            </div>
                            <span className="text-lg font-black text-white leading-none">
                                {faction.total_score ? Number(faction.total_score).toLocaleString(undefined, { maximumFractionDigits: 0 }) : 0}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Bottom Highlight Line */}
                <div className="absolute bottom-0 left-0 w-full h-[2px] bg-gradient-to-r from-transparent via-indigo-500/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
            </motion.div>
        </Link>
    )
}
