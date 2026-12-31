"use client"

import { Card } from "@/components/ui/card"
import { Ghost } from "lucide-react"
import { createClient } from "@/utils/supabase/client"
import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { GraveyardCard } from "./graveyard-card"

interface GraveyardRecord {
    id: string
    pz_username: string
    died_at: string
    stats: {
        hours_survived: number
        kills: {
            zombies: number
        }
        character: {
            name: string
            profession: string
            favorite_weapon: string
        }
    }
    hours_survived: number
    zombie_kills: number
}

export function ProfileGraveyard() {
    const params = useParams()
    const rawUsername = params.username as string
    const username = decodeURIComponent(rawUsername).replace('@', '')

    const [records, setRecords] = useState<GraveyardRecord[]>([])
    const [loading, setLoading] = useState(true)
    const supabase = createClient()

    useEffect(() => {
        async function fetchGraveyard() {
            setLoading(true)
            // 1. Get profile by username to match pz_username
            // Or if we know the username in URL IS the pz_username (or related).
            // Let's assume the params.username is the PZ username or we need to look it up.
            // In ProfilePage, we look up by pz_username ilike decodedUsername.

            // Let's try to fetch graveyard records where pz_username matches.
            const { data, error } = await supabase
                .from('graveyard')
                .select('*')
                .ilike('pz_username', username)
                .order('died_at', { ascending: false })

            if (data) {
                setRecords(data)
            }
            setLoading(false)
        }

        if (username) {
            fetchGraveyard()
        }
    }, [username, supabase])

    if (loading) {
        return (
            <div className="space-y-4">
                {[1, 2, 3].map(i => (
                    <div key={i} className="h-24 bg-card/20 rounded-xl animate-pulse" />
                ))}
            </div>
        )
    }

    if (records.length === 0) {
        return (
            <Card className="bg-card/50 border-border/60 min-h-[400px] flex flex-col items-center justify-center text-center p-8">
                <div className="h-16 w-16 bg-zinc-900/50 rounded-full flex items-center justify-center mb-4 ring-1 ring-white/10">
                    <Ghost className="h-8 w-8 text-zinc-500" />
                </div>
                <h3 className="text-xl font-semibold mb-2 text-zinc-300">No Deaths Recorded</h3>
                <p className="text-muted-foreground max-w-sm mx-auto">
                    This survivor has been incredibly lucky... or they just started.
                </p>
            </Card>
        )
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {records.map((record) => (
                <GraveyardCard key={record.id} record={record} />
            ))}
        </div>
    )
}
