import { Suspense } from "react"
import { fetchAllSeasons, fetchGlobalStats, fetchLeaderboardCount } from "@/app/actions/leaderboard-actions"
import { getLeaderboardWeights } from "@/app/actions/admin-leaderboard-actions"
import { createClient } from "@/utils/supabase/server"
import { SeasonSelector } from "@/components/leaderboard/season-selector"
import { LeaderboardNav } from "@/components/leaderboard/leaderboard-nav"
import { Trophy } from "lucide-react"
import { RealtimeGlobalStats } from "@/components/leaderboard/realtime-global-stats"
import { SeasonHeader } from "@/components/leaderboard/season-header"
import { PaginationControls } from "@/components/leaderboard/pagination-controls"
import { SeasonRewardsWidget } from "@/components/leaderboard/season-rewards-widget"
import { LeaderboardContent } from "@/components/leaderboard/leaderboard-content"
import { LeaderboardListSkeleton } from "@/components/leaderboard/leaderboard-list-skeleton"
import { LeaderboardLayout } from "@/components/leaderboard/leaderboard-layout"
import { UserPlacement } from "@/components/leaderboard/user-placement"

export const dynamic = "force-dynamic"

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ season?: string, category?: string, page?: string }> }) {
    const supabase = await createClient()
    const { data: { user: authUser } } = await supabase.auth.getUser()

    const params = await searchParams
    const seasonParam = params.season
    const categoryParam = params.category || 'overall'
    const pageParam = parseInt(params.page || '1')
    const PAGE_LIMIT = 10

    // View State Defaults
    let currentSeasonId = seasonParam
    let currentSeasonUuid: string | null = null

    // 1. Fetch Seasons first to determine current ID
    const seasonsData = await fetchAllSeasons()
    const activeSeason = seasonsData.find((s: any) => s.is_active)

    // 2. Resolve Target Season ID
    if (seasonParam === 'all-time') {
        currentSeasonId = 'all-time'
        currentSeasonUuid = 'all-time'
    } else if (seasonParam) {
        const s = seasonsData.find((s: any) => s.id === seasonParam)
        if (s) {
            currentSeasonId = s.id
            currentSeasonUuid = s.id
        } else {
            currentSeasonId = 'all-time'
            currentSeasonUuid = 'all-time'
        }
    } else {
        if (activeSeason) {
            currentSeasonId = activeSeason.id
            currentSeasonUuid = activeSeason.id
        } else {
            currentSeasonId = 'all-time'
            currentSeasonUuid = 'all-time'
        }
    }

    // 3. Fetch Weights, Stats, and Count in parallel
    const [globalStats, weights, totalCount] = await Promise.all([
        fetchGlobalStats(),
        getLeaderboardWeights(),
        fetchLeaderboardCount(currentSeasonUuid === 'all-time' ? null : currentSeasonUuid, categoryParam)
    ])

    const hasNextPage = totalCount > (pageParam * PAGE_LIMIT)

    // Current User Pz Name
    let currentUserPzName: string | undefined
    if (authUser) {
        const { data: profile } = await supabase.from('profiles').select('pz_username').eq('id', authUser.id).single()
        currentUserPzName = profile?.pz_username
    }

    return (
        <div className="min-h-screen text-white relative">
            <div className="relative container mx-auto px-4 py-8 max-w-7xl">

                {/* Hero Header */}
                <div className="flex flex-col md:flex-row items-center justify-between gap-6 mb-12">
                    <div className="text-center md:text-left">
                        <div className="flex items-center justify-center md:justify-start gap-3 mb-2">
                            <Trophy className="h-8 w-8 text-yellow-500" />
                            <h1 className="text-4xl md:text-5xl font-black uppercase tracking-tighter italic text-white drop-shadow-[0_0_15px_rgba(255,255,255,0.3)]">
                                Hall of Fame
                            </h1>
                        </div>
                        <p className="text-zinc-400 font-mono text-sm max-w-md">
                            Recognizing the elite survivors of Knox County.
                        </p>
                    </div>
                </div>

                <LeaderboardLayout sidebar={
                    <>
                        {/* Season Status */}
                        {(() => {
                            const active = seasonsData.find((s: any) => s.is_active)
                            const upcoming = seasonsData
                                .filter((s: any) => !s.is_active && new Date(s.start_at) > new Date())
                                .sort((a: any, b: any) => new Date(a.start_at).getTime() - new Date(a.start_at).getTime())[0]
                            return <SeasonHeader activeSeason={active} upcomingSeason={upcoming} />
                        })()}

                        {/* Rewards */}
                        {(() => {
                            const target = seasonsData.find((s: any) => s.id === currentSeasonId) || activeSeason
                            return target ? <SeasonRewardsWidget rewards={target.rewards} /> : null
                        })()}

                        {/* Global Stats */}
                        <RealtimeGlobalStats initialStats={globalStats} weights={weights} />
                    </>
                }>
                    <LeaderboardNav />

                    {/* COMMON CONTROLS (Pagination + Season) */}
                    <div className="flex md:flex-row items-center justify-between py-4 border-b border-white/5 gap-4 mb-8">
                        <div className="w-full md:w-auto">
                            <PaginationControls currentPage={pageParam} hasNextPage={hasNextPage} />
                        </div>
                        <div className="w-1/2 md:w-auto flex justify-end">
                            <SeasonSelector seasons={seasonsData} currentSeasonId={currentSeasonId || 'all-time'} className="w-full min-w-[200px]" />
                        </div>
                    </div>

                    {/* YOUR PLACEMENT - Only re-suspends on category/season change */}
                    {currentUserPzName && (
                        <Suspense key={`${currentSeasonUuid}-${categoryParam}-placement`} fallback={<div className="h-24 w-full bg-white/5 animate-pulse rounded-xl" />}>
                            <UserPlacement
                                seasonUuid={currentSeasonUuid === 'all-time' ? null : currentSeasonUuid}
                                category={categoryParam}
                                currentUserPzName={currentUserPzName}
                                weights={weights}
                            />
                        </Suspense>
                    )}

                    {/* MAIN LIST - Suspends on every page change */}
                    <Suspense key={`${currentSeasonUuid}-${categoryParam}-${pageParam}-list`} fallback={<LeaderboardListSkeleton />}>
                        <LeaderboardContent
                            seasonUuid={currentSeasonUuid === 'all-time' ? null : currentSeasonUuid}
                            category={categoryParam}
                            page={pageParam}
                            currentUserPzName={currentUserPzName}
                            weights={weights}
                        />
                    </Suspense>
                </LeaderboardLayout>

            </div>
        </div>
    )
}
