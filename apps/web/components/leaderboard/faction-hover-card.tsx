"use client"

import { useState, useEffect } from "react"
import {
    HoverCard,
    HoverCardContent,
    HoverCardTrigger,
} from "@/components/ui/hover-card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Shield, Trophy, ExternalLink, Loader2 } from "lucide-react"
import Link from 'next/link'
import { createClient } from "@/utils/supabase/client"

interface FactionMember {
    username: string
    character_name: string
    avatar_url: string
    score: number
    role: string
}

interface FactionHoverCardProps {
    children: React.ReactNode
    factionIdentifier?: string // Name or Tag
    variant?: 'full' | 'simple'
    // Fallback/Preloaded data
    faction?: {
        name: string
        tag: string,
        members?: FactionMember[],
        totalScore?: number
        rank?: number
    }
}

export function FactionHoverCard({ children, factionIdentifier, variant = 'full', faction: initialFaction }: FactionHoverCardProps) {
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [factionData, setFactionData] = useState<any>(initialFaction || null)

    useEffect(() => {
        if (open && !factionData && factionIdentifier) {
            setLoading(true)
            const fetchFaction = async () => {
                const supabase = createClient()

                // 1. Get Faction Details
                const { data: details, error: detailsError } = await supabase.rpc('get_faction_by_identifier', {
                    identifier: factionIdentifier
                })

                if (details && details[0]) {
                    const factionInfo = details[0]

                    // 2. Get Members with Scores
                    const { data: members, error: membersError } = await supabase.rpc('get_faction_members', {
                        faction_name_param: factionInfo.name
                    })

                    const memberList = members || []
                    const totalScore = memberList.reduce((acc: number, m: any) => acc + (m.score || 0), 0)

                    setFactionData({
                        name: factionInfo.name,
                        tag: factionInfo.tag,
                        image_url: factionInfo.image_url,
                        owner_username: factionInfo.owner_username, // Capture owner
                        members: memberList,
                        totalScore
                    })
                }
                setLoading(false)
            }
            fetchFaction()
        }
    }, [open, factionIdentifier, factionData])

    const members = factionData?.members || []
    const topMembers = members.slice(0, 10)

    return (
        <HoverCard open={open} onOpenChange={setOpen} openDelay={200} closeDelay={100}>
            <HoverCardTrigger asChild>
                {children}
            </HoverCardTrigger>
            <HoverCardContent className="w-80 p-0 overflow-hidden border border-white/10 bg-slate-800/95 backdrop-blur-xl shadow-2xl relative">
                {/* Background Texture */}
                <div className="absolute inset-0 opacity-[0.005] pointer-events-none" style={{ backgroundImage: `linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)`, backgroundSize: '20px 20px' }} />

                {loading ? (
                    <div className="p-8 flex items-center justify-center">
                        <Loader2 className="h-6 w-6 text-primary animate-spin" />
                    </div>
                ) : factionData ? (
                    <>
                        {/* Header */}
                        <div className="relative p-4 border-b border-white/5 bg-white/[0.02] space-y-3 z-10 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden">
                                    {factionData.image_url ? (
                                        <img src={factionData.image_url} alt={factionData.name} className="h-full w-full object-cover" />
                                    ) : (
                                        <Shield className="w-5 h-5 text-zinc-400" />
                                    )}
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h4 className="text-sm font-bold text-white truncate max-w-[150px]">
                                            {factionData.name}
                                        </h4>
                                        <span className="px-1.5 py-0.5 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-[10px] text-yellow-500 font-mono uppercase leading-none font-bold">
                                            {factionData.tag}
                                        </span>
                                    </div>
                                    {variant !== 'simple' && (
                                        <div className="text-[10px] text-zinc-500 font-mono mt-1">
                                            Total Score: {Math.floor(factionData.totalScore || 0).toLocaleString()}
                                        </div>
                                    )}
                                    {variant === 'simple' && (
                                        <div className="text-[10px] text-zinc-500 font-mono mt-1 flex items-center gap-1">
                                            <Shield className="w-3 h-3 text-amber-500" />
                                            Owner: <span className="text-zinc-300">{factionData.owner_username || "Unknown"}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Body: Members List */}
                        <div className="max-h-[250px] overflow-y-auto custom-scrollbar">
                            <div className="px-4 py-2">
                                <div className="text-[10px] uppercase font-bold text-zinc-600 tracking-wider mb-2 sticky top-0 bg-transparent backdrop-blur-md">
                                    {variant === 'simple' ? 'Members' : 'Top Contributors'}
                                </div>
                                <div className="space-y-1">
                                    {topMembers.length > 0 ? topMembers.map((member: any, i: number) => (
                                        <div key={member.username} className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-white/5 transition-colors group">
                                            {variant !== 'simple' && (
                                                <div className="text-[10px] text-zinc-600 font-mono w-4 font-bold">#{i + 1}</div>
                                            )}
                                            <Avatar className="h-6 w-6 border border-white/5">
                                                <AvatarImage src={member.avatar_url} />
                                                <AvatarFallback className="text-[8px] bg-zinc-800">
                                                    {member.username.substring(0, 2).toUpperCase()}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div className="flex-1 min-w-0">
                                                <div className="text-xs text-zinc-300 font-bold truncate">
                                                    {member.character_name}
                                                    {member.role === 'owner' && <span className="ml-1 text-[9px] text-amber-500 bg-amber-500/10 px-1 rounded">OWNER</span>}
                                                </div>
                                                <div className="text-[9px] text-zinc-500 truncate">@{member.username}</div>
                                            </div>
                                            {variant !== 'simple' && (
                                                <div className="text-right">
                                                    <div className="text-xs text-emerald-500 font-mono font-bold">
                                                        {Math.floor(member.score || 0).toLocaleString()}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )) : (
                                        <div className="text-center py-4 text-xs text-zinc-600 italic">No members found.</div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Footer Action */}
                        <div className="p-1 bg-white/5 border-t border-white/5 relative z-10">
                            <Link
                                href={`/factions/${factionData.tag || factionData.name.toLowerCase().replace(/\s+/g, '-')}`}
                                className="flex items-center justify-center w-full py-2 text-xs font-bold text-primary/80 hover:text-primary hover:bg-primary/10 rounded transition-all uppercase tracking-wider gap-2 group"
                            >
                                View Faction <ExternalLink className="w-3 h-3 opacity-50 group-hover:opacity-100 transition-opacity" />
                            </Link>
                        </div>
                    </>
                ) : (
                    <div className="p-4 text-center text-xs text-zinc-500">Faction data unavailable</div>
                )}
            </HoverCardContent>
        </HoverCard>
    )
}
