"use client"

import { createContext, useContext, useEffect, useState } from "react"
import { createClient } from "@/utils/supabase/client"

interface PresenceContextType {
    onlineUsers: any[]
}

const PresenceContext = createContext<PresenceContextType>({ onlineUsers: [] })

export function usePresence() {
    return useContext(PresenceContext)
}

export function PresenceProvider({ children, user, profile }: { children: React.ReactNode, user: any, profile: any }) {
    const [onlineUsers, setOnlineUsers] = useState<any[]>([])
    const supabase = createClient()

    useEffect(() => {
        if (!user || !profile) return

        const channel = supabase.channel('online-users', {
            config: {
                presence: {
                    key: user.id,
                },
            },
        })

        channel
            .on('presence', { event: 'sync' }, () => {
                const state = channel.presenceState()
                const users = Object.values(state)
                    .flat()
                    .map((p: any) => p.user)
                    // Filter unique by pz_username
                    .filter((user, index, self) =>
                        index === self.findIndex((u) => u.pz_username === user.pz_username)
                    )
                setOnlineUsers(users)
            })
            .subscribe(async (status) => {
                if (status === 'SUBSCRIBED') {
                    await channel.track({
                        user: {
                            id: user.id,
                            characterName: profile.characterName,
                            avatarUrl: profile.avatarUrl || profile.avatar_url, // Handle both cases for safety
                            pz_username: profile.pz_username,
                            username: profile.username,
                            equippedBorder: profile.equippedBorder,
                        },
                        online_at: new Date().toISOString(),
                    })
                }
            })

        return () => {
            supabase.removeChannel(channel)
        }
    }, [user, profile, supabase])

    return (
        <PresenceContext.Provider value={{ onlineUsers }}>
            {children}
        </PresenceContext.Provider>
    )
}
