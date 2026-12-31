"use client"

import { Card } from "@/components/ui/card"
import { Skull, Clock, Crosshair, Heart, User, ChevronDown, ChevronUp, FileWarning } from "lucide-react"
import { motion, AnimatePresence } from "framer-motion"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { useState } from "react"
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from "@/components/ui/tooltip"

interface GraveyardCardProps {
    record: any
}

export function GraveyardCard({ record }: GraveyardCardProps) {
    const [isExpanded, setIsExpanded] = useState(false)

    // Data Extraction
    const stats = record.stats || {}
    const character = stats.character || {}
    const kills = stats.kills || {}
    const hours = stats.hours_survived || 0
    const skills = stats.skills || []
    const traits = stats.traits || []
    const faction = stats.faction || {}
    const username = stats.username || record.pz_username || "Unknown"

    // Calculate time
    const daysSurvived = Math.floor(hours / 24)
    const hoursSurvived = Math.floor(hours % 24)

    // Parse Weapon
    const weaponFull = character.favorite_weapon || "Bare Hands"
    const weaponName = weaponFull.split('[')[0]?.trim() || weaponFull

    const pzUsername = stats.username || record.pz_username
    const factionTag = faction.tag

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            whileHover={{ y: -4, scale: 1.01 }}
            transition={{ duration: 0.3 }}
            className="group relative"
        >
            {/* Caution/Hazard Striping (Top) */}
            <div className="h-1.5 w-full bg-repeating-linear-gradient-45 from-red-900/40 via-red-900/40 to-transparent from-[10px] via-[20px] to-[20px] rounded-t-xl opacity-50" />

            <Card className="relative bg-gradient-to-r from-red-950/20 via-black/80 to-red-950/20 backdrop-blur-sm border-red-900/40 border-l-[4px] border-l-red-600 rounded-lg overflow-hidden shadow-2xl hover:shadow-red-900/20 hover:border-red-500/50 transition-all duration-300 p-0 gap-0">
                {/* Watermark */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.03] pointer-events-none scale-150 rotate-[-12deg]">
                    <Skull className="h-64 w-64 text-red-500" />
                </div>

                <div className="px-3 py-4 relative">
                    {/* Header: Official Report Look */}
                    <div className="flex items-start justify-between mb-3 border-b border-red-900/20 pb-2">
                        <div className="space-y-0.5">
                            <div className="flex items-center gap-2 text-red-500 font-mono text-[10px] tracking-[0.2em] font-bold uppercase mb-0.5">
                                <FileWarning className="h-3 w-3" />
                                Death Record
                            </div>
                            <h2 className="text-xl font-black text-white tracking-tight uppercase leading-none flex items-center gap-2 flex-wrap">
                                {character.name || "Unknown Survivor"}
                                {pzUsername && (
                                    <span className="text-[10px] bg-zinc-800 text-zinc-300 px-2 py-0.5 rounded-full border border-white/10 font-mono tracking-normal font-medium uppercase">
                                        @{pzUsername}
                                    </span>
                                )}
                                {factionTag && (
                                    <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full border border-primary/20 font-mono tracking-wider font-medium">
                                        {factionTag}
                                    </span>
                                )}
                            </h2>
                            <div className="text-[10px] font-mono text-zinc-500 flex items-center gap-3 pt-1">
                                <span>ID: #{record.id?.slice(0, 8).toUpperCase()}</span>
                                <span className="opacity-30">|</span>
                                <span>{new Date(record.died_at).toLocaleString(undefined, {
                                    year: 'numeric',
                                    month: 'numeric',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit'
                                })}</span>
                            </div>
                        </div>

                        {/* Stamp */}
                        <div className="border-[2px] border-red-700/30 text-red-700/50 rounded px-2 py-0.5 font-black text-sm uppercase tracking-widest rotate-[-6deg] opacity-80 select-none">
                            DECEASED
                        </div>
                    </div>

                    {/* Main Stats Grid (Always Visible) */}
                    <div className="flex flex-col gap-2 mb-3">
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
                                    {(kills.zombies || 0).toLocaleString()}
                                </div>
                            </div>

                            {/* Bandit Kills */}
                            <div className="p-2 bg-zinc-900/50 rounded border border-white/5">
                                <div className="flex items-center gap-1.5 mb-1">
                                    <Crosshair className="h-3 w-3 text-orange-500" />
                                    <span className="text-[9px] text-zinc-500 uppercase tracking-widest leading-none">Bandits Killed</span>
                                </div>
                                <div className="text-sm font-bold text-white flex items-baseline gap-1">
                                    {(kills.bandits || 0).toLocaleString()}
                                </div>
                            </div>

                            {/* Survivor Kills */}
                            <div className="p-2 bg-zinc-900/50 rounded border border-white/5">
                                <div className="flex items-center gap-1.5 mb-1">
                                    <User className="h-3 w-3 text-yellow-500" />
                                    <span className="text-[9px] text-zinc-500 uppercase tracking-widest leading-none">Survivors Killed</span>
                                </div>
                                <div className="text-sm font-bold text-white flex items-baseline gap-1">
                                    {(kills.survivors || 0).toLocaleString()}
                                </div>
                            </div>
                        </div>

                        {/* Weapon Row */}
                        <div className="flex items-center gap-2 p-2 bg-zinc-900/50 rounded border border-white/5 h-8">
                            <Heart className="h-3 w-3 text-pink-500 fill-pink-500" />
                            <div className="flex items-center gap-2">
                                <span className="text-[9px] text-zinc-500 uppercase tracking-widest leading-none">Favorite Weapon:</span>
                                <span className="text-xs font-bold text-zinc-200">{weaponName}</span>
                            </div>
                        </div>
                    </div>

                    {/* Expandable Details */}
                    <AnimatePresence>
                        {isExpanded && (
                            <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                className="overflow-hidden"
                            >
                                <div className="pt-2 pb-4 space-y-4 border-t border-dashed border-white/10 mt-2">
                                    {/* Skills Section */}
                                    {skills.length > 0 && (
                                        <div>
                                            <h4 className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-2">Top Skills</h4>
                                            <div className="grid grid-cols-2 gap-2">
                                                {skills.map((skill: any) => (
                                                    <div key={skill.id} className="flex items-center justify-between text-xs p-1.5 bg-white/5 rounded border border-white/5">
                                                        <span className="text-zinc-300 font-mono">{skill.name}</span>
                                                        <span className="text-primary font-bold">Lvl {skill.level}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* Traits Section */}
                                    {traits.length > 0 && (
                                        <div>
                                            <h4 className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-2">Traits</h4>
                                            <div className="flex flex-wrap gap-1.5">
                                                {traits.map((trait: any) => (
                                                    <TooltipProvider key={trait.type}>
                                                        <Tooltip>
                                                            <TooltipTrigger>
                                                                <span className={cn(
                                                                    "px-2 py-0.5 rounded text-[10px] font-mono border",
                                                                    trait.cost > 0 ? "bg-green-500/10 text-green-400 border-green-500/20" : "bg-red-500/10 text-red-400 border-red-500/20"
                                                                )}>
                                                                    {trait.name}
                                                                </span>
                                                            </TooltipTrigger>
                                                            <TooltipContent className="max-w-[200px] text-xs bg-zinc-950 border-white/10">
                                                                <p className="font-bold mb-1">{trait.name} ({trait.cost})</p>
                                                                <p className="text-zinc-400">{trait.desc}</p>
                                                            </TooltipContent>
                                                        </Tooltip>
                                                    </TooltipProvider>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {/* Footer / Expand Toggle */}
                    <div className="flex items-center justify-center pt-2 border-t border-dashed border-red-900/30">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setIsExpanded(!isExpanded)}
                            className="h-6 gap-1.5 text-[10px] uppercase font-mono text-zinc-500 hover:text-white hover:bg-white/5"
                        >
                            {isExpanded ? (
                                <>
                                    <ChevronUp className="h-3 w-3" />
                                    Hide Details
                                </>
                            ) : (
                                <>
                                    <ChevronDown className="h-3 w-3" />
                                    View Full Record
                                </>
                            )}
                        </Button>
                    </div>

                </div>

                {/* Caution/Hazard Striping (Bottom) */}
                <div className="h-1.5 w-full bg-repeating-linear-gradient-45 from-red-900/40 via-red-900/40 to-transparent from-[10px] via-[20px] to-[20px] rounded-b-xl opacity-50" />
            </Card>
        </motion.div>
    )
}
