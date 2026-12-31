import { fetchUserRank, fetchUserEarnerRank, fetchUserFactionRank } from "@/app/actions/leaderboard-actions"
import { RankingList } from "@/components/leaderboard/ranking-list"
import { FactionsList } from "@/components/leaderboard/factions-list"
import { EarnersList } from "@/components/leaderboard/earners-list"

interface UserPlacementProps {
    seasonUuid: string | null
    category: string
    currentUserPzName: string
    weights: any
}

export async function UserPlacement({
    seasonUuid,
    category,
    currentUserPzName,
    weights
}: UserPlacementProps) {
    let userRankData: any = null

    if (category === 'factions') {
        userRankData = await fetchUserFactionRank(currentUserPzName, seasonUuid)
    } else if (category === 'earners') {
        userRankData = await fetchUserEarnerRank(currentUserPzName, seasonUuid)
    } else {
        userRankData = await fetchUserRank(currentUserPzName, seasonUuid)
    }

    if (!userRankData) return null

    return (
        <div className="mb-8">
            <div className="text-[10px] uppercase font-bold text-primary tracking-widest mb-2 px-1 flex items-center gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Your Placement
            </div>
            {category === 'earners' ? (
                <EarnersList players={[userRankData]} currentUserPzName={currentUserPzName} hideHeader={true} />
            ) : category === 'factions' ? (
                <FactionsList factions={[userRankData]} hideHeader={true} weights={weights} currentFactionName={userRankData?.faction_name} />
            ) : (
                <RankingList players={[userRankData]} weights={weights} hideHeader={true} currentUserPzName={currentUserPzName} />
            )}
        </div>
    )
}
