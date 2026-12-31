"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/utils/supabase/client"
import { RankingList } from "@/components/leaderboard/ranking-list"
import { fetchLeaderboard } from "@/app/actions/leaderboard-actions"
import { useRouter } from "next/navigation"

interface RealtimeRankingListProps {
    initialPlayers: any[]
    weights: any
    seasonId?: string | null
    currentUserPzName?: string
    page?: number
    startRank?: number
}

export function RealtimeRankingList({ initialPlayers, weights, seasonId, currentUserPzName, page = 1, startRank = 1 }: RealtimeRankingListProps) {
    const [players, setPlayers] = useState(initialPlayers)
    const supabase = createClient()
    const router = useRouter()

    useEffect(() => {
        setPlayers(initialPlayers)
    }, [initialPlayers])

    useEffect(() => {
        const channel = supabase.channel('realtime-leaderboard')
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'player_stats'
                },
                async () => {
                    // Fetch new data for current page
                    const { data } = await fetchLeaderboard(seasonId, page)
                    setPlayers(data)
                }
            )
            .subscribe()

        return () => {
            supabase.removeChannel(channel)
        }
    }, [seasonId, page, supabase])

    return <RankingList players={players} weights={weights} currentUserPzName={currentUserPzName} startRank={startRank} />
}
