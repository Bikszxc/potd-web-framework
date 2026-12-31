"use client"

import { format } from "date-fns"
import { SeasonCountdown } from "@/components/leaderboard/season-countdown"
import { useRouter } from "next/navigation"
import { transitionSeasons } from "@/app/actions/leaderboard-actions"
import { GamerCard } from "@/components/ui/gamer-ui"

interface SeasonHeaderProps {
    activeSeason: any
    upcomingSeason: any
}

export function SeasonHeader({ activeSeason, upcomingSeason }: SeasonHeaderProps) {
    const router = useRouter()

    const handleActiveSeasonEnd = async () => {
        // Trigger server-side transition logic
        await transitionSeasons()
        // Determine where to go. User requested "all-time" if active ends.
        router.push('/leaderboards?season=all-time')
        router.refresh()
    }

    const handleUpcomingSeasonStart = async () => {
        // Trigger server-side transition logic
        const newActiveId = await transitionSeasons()
        // If we got a new active ID (which should be the upcoming one), go there.
        if (newActiveId) {
            router.push(`/leaderboards?season=${newActiveId}`)
        } else {
            // Fallback (maybe failed to activate?)
            router.push('/leaderboards')
        }
        router.refresh()
    }

    if (!activeSeason && !upcomingSeason) {
        return (
            <div className="w-full mb-6 p-6 rounded-xl border border-white/5 bg-white/5 flex flex-col items-center justify-center text-center gap-2 border-dashed">
                <div className="h-10 w-10 rounded-full bg-zinc-900 flex items-center justify-center mb-1">
                    <span className="text-zinc-600 font-bold">?</span>
                </div>
                <div className="text-sm font-bold text-zinc-500 uppercase tracking-wide">
                    No Active Season
                </div>
                <div className="text-[10px] font-mono text-zinc-600 uppercase tracking-wider">
                    Systems Offline
                </div>
            </div>
        )
    }

    return (
        <div className="flex flex-col gap-4 w-full mb-8">
            {/* Active Season Card */}
            {activeSeason && (
                <GamerCard className="relative overflow-hidden p-6 group">
                    {/* Background Logo */}
                    {activeSeason.logo_url && (
                        <div className="absolute -right-10 -top-8 w-40 h-40 opacity-[0.3] grayscale group-hover:opacity-[0.15] transition-opacity duration-500 pointer-events-none rotate-12">
                            <img src={activeSeason.logo_url} alt="" className="w-full h-full object-cover" />
                        </div>
                    )}

                    {/* Content */}
                    <div className="relative z-10 flex flex-col gap-4">
                        <div className="flex justify-between items-start">
                            <div>
                                <div className="text-[10px] font-bold uppercase tracking-widest text-emerald-500 mb-2 flex items-center gap-1.5">
                                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_currentColor]" />
                                    Active Season
                                </div>
                                <h2 className="text-2xl font-black uppercase tracking-tighter text-white leading-none">
                                    {activeSeason.name}
                                </h2>
                            </div>
                        </div>

                        {/* Timer Box */}
                        <div className="mt-1 p-3 rounded-lg bg-black/40 border border-white/5 backdrop-blur-md">
                            <div className="flex justify-between items-center mb-1">
                                <span className="text-[10px] uppercase text-zinc-500 font-bold tracking-wide">Time Remaining</span>
                            </div>
                            <SeasonCountdown
                                targetDate={activeSeason.end_at}
                                className="text-xl md:text-2xl text-emerald-400 font-mono tracking-tight font-black"
                                onComplete={handleActiveSeasonEnd}
                            />
                            <div className="text-[10px] text-zinc-600 font-mono mt-1 pt-1 border-t border-white/5 uppercase">
                                Ends: {format(new Date(activeSeason.end_at), 'MMM d, h:mm a')}
                            </div>
                        </div>
                    </div>
                </GamerCard>
            )}

            {/* Upcoming Season Card */}
            {upcomingSeason && (
                <GamerCard className="p-4 relative overflow-hidden group hover:bg-white/[0.02] transition-colors">
                    <div className="flex justify-between items-center mb-3">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-blue-400 flex items-center gap-1.5 px-2 py-0.5 rounded bg-blue-500/10 border border-blue-500/10">
                            <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                            Next Up
                        </span>
                    </div>
                    <div className="flex items-center gap-4">
                        {upcomingSeason.logo_url && (
                            <img src={upcomingSeason.logo_url} className="w-12 h-12 rounded object-cover opacity-80" />
                        )}
                        <div>
                            <h3 className="text-sm font-bold uppercase tracking-tight text-zinc-300 group-hover:text-white transition-colors">
                                {upcomingSeason.name}
                            </h3>
                            <div className="flex items-center gap-2 text-[10px] font-mono text-zinc-500 mt-1">
                                <span>Starts in:</span>
                                <SeasonCountdown targetDate={upcomingSeason.start_at} className="text-blue-400 font-bold" onComplete={handleUpcomingSeasonStart} />
                            </div>
                        </div>
                    </div>
                </GamerCard>
            )}
        </div>
    )
}
