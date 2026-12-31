import { Suspense } from "react"
import { AdminLeaderboardNav } from "@/components/admin/admin-leaderboard-nav"
import { ManageSeasonsView } from "@/components/admin/seasons/manage-seasons-view"
import { ConfigurationView } from "@/components/admin/config/configuration-view"
import { getLeaderboardWeights, getSeasons } from "@/app/actions/admin-leaderboard-actions"

export const dynamic = "force-dynamic"

export default async function AdminLeaderboardPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
    const params = await searchParams
    const tab = params.tab || "seasons"

    // Fetch Data Parallel
    const [seasons, weights] = await Promise.all([
        getSeasons(),
        getLeaderboardWeights()
    ])

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-2">
                <h1 className="text-2xl font-black text-white uppercase tracking-tight">Leaderboard Management</h1>
                <p className="text-zinc-400">Control seasons, scoring, and moderation.</p>
            </div>

            <AdminLeaderboardNav />

            {/* Content Area */}
            <div className="min-h-[500px] animate-in fade-in slide-in-from-bottom-2 duration-500">
                {tab === "seasons" ? (
                    <ManageSeasonsView initialSeasons={seasons} />
                ) : (
                    <ConfigurationView initialWeights={weights} />
                )}
            </div>
        </div>
    )
}
