"use client"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { FactionMember } from "@/types/factions"
import { Crown, MoreVertical, Shield, ShieldAlert, ShieldCheck, User } from "lucide-react"
import Link from "next/link"
import { manageFactionMember } from "@/app/actions/faction-actions"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { cn } from "@/lib/utils"
import { UserHoverCard } from "@/components/profile/user-hover-card"

interface FactionMemberRowProps {
    member: FactionMember
    factionId: string
    isOwner: boolean
}

export function FactionMemberRow({ member, factionId, isOwner }: FactionMemberRowProps) {
    const router = useRouter()
    const [isLoading, setIsLoading] = useState(false)

    const handleAction = async (action: 'promote' | 'demote') => {
        setIsLoading(true)
        try {
            const result = await manageFactionMember(factionId, member.username, action)
            if (result.error) {
                toast.error(result.error)
            } else {
                toast.success(`Successfully ${action}d ${member.character_name}`)
                router.refresh()
            }
        } catch (e) {
            toast.error("An error occurred")
        } finally {
            setIsLoading(false)
        }
    }

    const getRoleBadge = (role: string) => {
        if (role === 'owner') return { icon: Crown, color: "text-amber-500", bg: "bg-amber-500/10", border: "border-amber-500/20" }
        if (role === 'moderator') return { icon: Shield, color: "text-blue-400", bg: "bg-blue-400/10", border: "border-blue-400/20" }
        return { icon: User, color: "text-zinc-500", bg: "bg-zinc-500/10", border: "border-zinc-500/20" }
    }

    const roleBadge = getRoleBadge(member.role)
    const RoleIcon = roleBadge.icon

    return (
        <div className="group relative flex items-center gap-4 p-4 rounded-xl bg-zinc-950/40 border border-white/5 hover:border-white/10 hover:bg-white/5 transition-all duration-300 backdrop-blur-sm overflow-hidden">
            {/* Background Texture on Hover */}
            <div className="absolute inset-0 opacity-0 group-hover:opacity-10 pointer-events-none transition-opacity bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-primary via-transparent to-transparent" />

            {/* Avatar with HoverCard */}
            <UserHoverCard author={{
                name: member.character_name,
                username: member.username,
                routingId: member.username, // Using username as routingId
                avatarUrl: member.avatar_url || undefined,
                fallback: member.username[0]
            }}>
                <Link href={`/${member.username}`} className="relative shrink-0">
                    <Avatar className={cn(
                        "h-12 w-12 border-2 transition-colors",
                        member.role === 'owner' ? "border-amber-500/30 group-hover:border-amber-500/50 shadow-[0_0_15px_rgba(245,158,11,0.1)]" :
                            member.role === 'moderator' ? "border-blue-500/30 group-hover:border-blue-500/50 shadow-[0_0_10px_rgba(59,130,246,0.1)]" :
                                "border-white/10 group-hover:border-white/20"
                    )}>
                        <AvatarImage src={member.avatar_url || undefined} className="object-cover" />
                        <AvatarFallback className="bg-zinc-950 text-zinc-500">{member.username[0]}</AvatarFallback>
                    </Avatar>
                </Link>
            </UserHoverCard>

            <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                    <Link href={`/${member.username}`} className="font-bold text-base text-zinc-200 group-hover:text-primary transition-colors truncate">
                        {member.character_name}
                    </Link>
                    {/* Role Badge */}
                    <div className={cn(
                        "flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border",
                        roleBadge.bg, roleBadge.color, roleBadge.border
                    )}>
                        <RoleIcon className="w-3 h-3" />
                        <span>{member.role}</span>
                    </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-zinc-500 font-mono">
                    <span>@{member.username}</span>
                </div>
            </div>

            {/* Stats (Optional - if we have member stats) */}
            <div className="hidden md:flex flex-col items-end mr-2">
                {/* Reserved for member-specific contribution stats like "Donated: $50k" or "Kills: 1200" */}
            </div>

            {/* Management Actions */}
            {isOwner && member.role !== 'owner' && (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-zinc-500 hover:text-white hover:bg-white/10" disabled={isLoading}>
                            <MoreVertical className="h-4 w-4" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56 bg-zinc-900 border-zinc-800 text-zinc-200 shadow-2xl backdrop-blur-xl">
                        {member.role === 'member' && (
                            <DropdownMenuItem onClick={() => handleAction('promote')} className="cursor-pointer py-2.5 focus:bg-blue-500/10 focus:text-blue-400">
                                <ShieldCheck className="h-4 w-4 mr-2 text-blue-500" />
                                <div className="flex flex-col">
                                    <span className="font-bold">Promote to Moderator</span>
                                    <span className="text-xs text-zinc-500">Grant management permissions</span>
                                </div>
                            </DropdownMenuItem>
                        )}
                        {member.role === 'moderator' && (
                            <DropdownMenuItem onClick={() => handleAction('demote')} className="cursor-pointer py-2.5 focus:bg-orange-500/10 focus:text-orange-400">
                                <ShieldAlert className="h-4 w-4 mr-2 text-orange-500" />
                                <div className="flex flex-col">
                                    <span className="font-bold">Demote to Member</span>
                                    <span className="text-xs text-zinc-500">Revoke permissions</span>
                                </div>
                            </DropdownMenuItem>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            )}
        </div>
    )
}
