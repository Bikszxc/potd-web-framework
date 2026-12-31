"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/utils/supabase/client"
import { LeaderboardSidebar } from "@/components/leaderboard/leaderboard-sidebar"
import { fetchGlobalStats } from "@/app/actions/leaderboard-actions"

interface RealtimeGlobalStatsProps {
    initialStats: any
    weights?: any
}

export function RealtimeGlobalStats({ initialStats, weights }: RealtimeGlobalStatsProps) {
    const [stats, setStats] = useState(initialStats)
    const supabase = createClient()

    useEffect(() => {
        setStats(initialStats)
    }, [initialStats])

    useEffect(() => {
        // Subscribe to changes that affect global stats (player_stats)
        const channel = supabase.channel('realtime-global-stats')
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'player_stats'
                },
                async () => {
                    // Fetch new data
                    const newData = await fetchGlobalStats()
                    setStats(newData)
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [supabase])

    return <LeaderboardSidebar stats={stats} weights={weights} />
}
