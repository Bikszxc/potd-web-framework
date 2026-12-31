"use client"

import { GamerCard } from "@/components/ui/gamer-ui"
import { Users } from "lucide-react"
import Link from "next/link"
import { usePresence } from "@/components/providers/presence-provider"
import { ProfileAvatar } from "@/components/profile/profile-avatar"

interface PresenceTrackerProps {
    currentUser: any
    profile: any
}

export function PresenceTracker({ currentUser, profile }: PresenceTrackerProps) {
    const { onlineUsers } = usePresence()

    return (
        <GamerCard className="p-6 relative overflow-hidden group">
            <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-500">
                    <Users className="h-5 w-5" />
                </div>
                <div>
                    <h3 className="font-bold text-white leading-none">Transmitting Signals</h3>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-1">Website Presence</p>
                </div>
            </div>

            <div className="space-y-6">
                {/* Avatars Grid */}
                <div className="flex flex-wrap gap-2">
                    {onlineUsers.length > 0 ? (
                        onlineUsers.map((user) => (
                            <Link
                                href={`/${user.pz_username}`}
                                key={user.pz_username}
                                className="relative group/avatar cursor-pointer"
                                title={`${user.characterName?.trim() || user.pz_username || user.username} (@${user.pz_username || user.username})`}
                            >
                                <ProfileAvatar
                                    src={user.avatarUrl}
                                    border={user.equippedBorder}
                                    fallback={(user.characterName?.trim() || user.pz_username || user.username).slice(0, 2).toUpperCase()}
                                    className="h-10 w-10"
                                    animateOnHover={true}
                                />
                                <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full z-20" />
                            </Link>
                        ))
                    ) : (
                        <div className="w-full py-4 text-center">
                            <span className="text-xs text-zinc-500 font-mono animate-pulse italic">Scanning for signals...</span>
                        </div>
                    )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                    <div className="flex -space-x-2">
                        {[...Array(3)].map((_, i) => (
                            <div key={i} className="w-1.5 h-1.5 rounded-full bg-indigo-500/40 animate-pulse" style={{ animationDelay: `${i * 0.2}s` }} />
                        ))}
                    </div>
                    <span className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">
                        {onlineUsers.length} active survivor{onlineUsers.length !== 1 ? 's' : ''} detected
                    </span>
                </div>

                <p className="text-[10px] text-zinc-500 font-mono leading-relaxed uppercase">
                    Monitoring local frequencies for active survivor signals in this sector.
                </p>
            </div>
        </GamerCard>
    )
}
