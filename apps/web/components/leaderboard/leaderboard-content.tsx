import { fetchLeaderboard, fetchTopFactions, fetchTopEarners, fetchUserRank, fetchUserEarnerRank, fetchUserFactionRank } from "@/app/actions/leaderboard-actions"
import { RankingList } from "@/components/leaderboard/ranking-list"
import { FactionsList } from "@/components/leaderboard/factions-list"
import { EarnersList } from "@/components/leaderboard/earners-list"
import { RealtimeRankingList } from "@/components/leaderboard/realtime-ranking-list"
import { FactionEntry } from "@/types/leaderboard"

export async function LeaderboardContent({
    seasonUuid,
    category,
    page,
    currentUserPzName,
    weights
}: {
    seasonUuid: string | null,
    category: string,
    page: number,
    currentUserPzName?: string,
    weights: any
}) {
    const PAGE_LIMIT = 10
    const offset = (page - 1) * PAGE_LIMIT

    let leaderboardData: any[] = []
    let factionsData: FactionEntry[] = []
    let earnersData: any[] = []

    let userFactionName: string | undefined

    if (category === 'factions') {
        const allFactions = await fetchTopFactions(seasonUuid)
        // Client-side pagination for Factions (since RPC returns top 50)
        factionsData = allFactions.slice(offset, offset + PAGE_LIMIT)

        if (currentUserPzName) {
            const userRankData = await fetchUserFactionRank(currentUserPzName, seasonUuid)
            userFactionName = userRankData?.faction_name
        }

    } else if (category === 'earners') {
        const allEarners = await fetchTopEarners(seasonUuid)
        // Client-side pagination for Earners
        earnersData = allEarners.slice(offset, offset + PAGE_LIMIT)

    } else {
        // Overall
        const lbResult = await fetchLeaderboard(seasonUuid, page, PAGE_LIMIT)
        leaderboardData = lbResult.data || []
    }

    return (
        <div className="space-y-8 animate-in fade-in duration-300">
            {/* CONTENT: OVERALL */}
            {category === 'overall' && (
                <RealtimeRankingList
                    initialPlayers={leaderboardData}
                    weights={weights}
                    seasonId={seasonUuid === 'all-time' ? null : seasonUuid}
                    currentUserPzName={currentUserPzName}
                    page={page}
                    startRank={offset + 1}
                />
            )}

            {/* CONTENT: FACTIONS */}
            {category === 'factions' && (
                <FactionsList factions={factionsData} startRank={offset + 1} weights={weights} currentFactionName={userFactionName} />
            )}

            {/* CONTENT: EARNERS */}
            {category === 'earners' && (
                <EarnersList players={earnersData} currentUserPzName={currentUserPzName} startRank={offset + 1} />
            )}
        </div>
    )
}
