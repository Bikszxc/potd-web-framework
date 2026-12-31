"use client"

import { useRef, useState, useLayoutEffect, useEffect } from "react"
import { PresenceTracker } from "@/components/news-feed/presence-tracker"
import { ServerStatus } from "@/components/news-feed/server-status"
import { GamerCard } from "@/components/ui/gamer-ui"
import { Newspaper, Swords, ChevronRight } from "lucide-react"
import { createClient } from "@/utils/supabase/client"
import { formatDistanceToNow } from "date-fns"

interface NewsFeedSidebarProps {
    user: any
    profile: {
        characterName: string
        avatarUrl: string
        pz_username: string
        username: string
    }
}

export function NewsFeedSidebar({ user, profile }: NewsFeedSidebarProps) {
    const sidebarRef = useRef<HTMLDivElement>(null)
    const [stickyStyle, setStickyStyle] = useState<React.CSSProperties>({})
    const [announcements, setAnnouncements] = useState<any[]>([])
    const [loading, setLoading] = useState(true)
    const supabase = createClient()

    useEffect(() => {
        const fetchAnnouncements = async () => {
            const { data, error } = await supabase
                .from("announcements")
                .select("*")
                .eq("is_active", true)
                .order("created_at", { ascending: false })
                .limit(5)

            if (data && !error) {
                setAnnouncements(data)
            }
            setLoading(false)
        }

        fetchAnnouncements()
    }, [])

    useLayoutEffect(() => {
        const updateSticky = () => {
            if (!sidebarRef.current) return
            const sidebarHeight = sidebarRef.current.offsetHeight
            const viewportHeight = window.innerHeight

            const HEADER_OFFSET = 32 // 8rem = 128px
            const BOTTOM_BUMPER = 32 // 2rem = 32px

            // Calculate sticky position based on height
            const calculatedTop = Math.min(
                HEADER_OFFSET,
                viewportHeight - sidebarHeight - BOTTOM_BUMPER
            )

            setStickyStyle({
                position: 'sticky',
                top: `${calculatedTop}px`,
            })
        }

        const observer = new ResizeObserver(updateSticky)
        if (sidebarRef.current) {
            observer.observe(sidebarRef.current)
        }

        window.addEventListener('scroll', updateSticky)
        window.addEventListener('resize', updateSticky)
        updateSticky()

        return () => {
            observer.disconnect()
            window.removeEventListener('scroll', updateSticky)
            window.removeEventListener('resize', updateSticky)
        }
    }, [])

    const openAnnouncement = (announcement: any) => {
        window.dispatchEvent(new CustomEvent('open-announcement', { detail: announcement }))
    }

    return (
        <div className="w-full h-full">
            <div ref={sidebarRef} style={stickyStyle} className="space-y-6">
                <GamerCard className="p-6">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 rounded-lg bg-blue-500/10 text-blue-500">
                            <Newspaper className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-white leading-none">Latest News</h3>
                            <p className="text-[10px] text-muted-foreground uppercase tracking-widest mt-1">Headlines</p>
                        </div>
                    </div>
                    <div className="space-y-4">
                        {loading ? (
                            <div className="space-y-3">
                                {[1, 2, 3].map((i) => (
                                    <div key={i} className="h-12 w-full bg-white/5 animate-pulse rounded-lg" />
                                ))}
                            </div>
                        ) : announcements.length > 0 ? (
                            <div className="space-y-2">
                                {announcements.map((announcement) => (
                                    <button
                                        key={announcement.id}
                                        onClick={() => openAnnouncement(announcement)}
                                        className="w-full text-left group transition-all duration-300 hover:scale-105 cursor-pointer"
                                    >
                                        <div className="p-3 rounded-lg bg-white/[0.02] border border-white/5 group-hover:bg-blue-500/10 group-hover:border-blue-500/20 transition-all">
                                            <div className="flex items-center justify-between gap-2">
                                                <h4 className="text-xs font-bold text-zinc-200 group-hover:text-blue-400 transition-colors line-clamp-1">
                                                    {announcement.title}
                                                </h4>
                                                <ChevronRight className="h-3 w-3 text-zinc-600 group-hover:text-blue-500 transition-colors" />
                                            </div>
                                            <p className="text-[9px] font-mono text-zinc-600 group-hover:text-blue-500/60 uppercase tracking-wider mt-1">
                                                {formatDistanceToNow(new Date(announcement.created_at), { addSuffix: true })}
                                            </p>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <p className="text-sm text-zinc-500 italic font-mono">No new bulletins from the quarantine zone.</p>
                        )}
                    </div>
                </GamerCard>

                <ServerStatus />

                <PresenceTracker
                    currentUser={user}
                    profile={profile}
                />
            </div>
        </div>
    )
}
