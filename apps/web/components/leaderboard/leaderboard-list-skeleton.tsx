import { Skeleton } from "@/components/ui/skeleton"

export function LeaderboardListSkeleton() {
    return (
        <div className="space-y-2 animate-in fade-in duration-500">
            {/* Header Row */}
            <div className="hidden md:grid grid-cols-12 gap-2 px-4 py-2 mb-2 h-8 bg-card/40 rounded-xl">
                <div className="col-span-1" />
                <Skeleton className="col-span-3 h-4 bg-white/5 rounded self-center" />
                <Skeleton className="col-span-6 h-4 bg-white/5 rounded self-center" />
                <Skeleton className="col-span-2 h-4 bg-white/5 rounded self-center" />
            </div>

            {/* Rows */}
            {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 md:gap-4 p-3 items-center rounded-xl border border-white/5 bg-zinc-950/40 h-20">
                    {/* Rank */}
                    <div className="col-span-2 md:col-span-1 flex justify-center">
                        <Skeleton className="h-10 w-10 rounded-lg bg-white/10" />
                    </div>

                    {/* Survivor */}
                    <div className="col-span-10 md:col-span-3 flex items-center gap-3">
                        <Skeleton className="h-10 w-10 rounded-full bg-white/10" />
                        <div className="space-y-1.5 flex-1">
                            <Skeleton className="h-4 w-24 bg-white/10" />
                            <Skeleton className="h-3 w-16 bg-white/5" />
                        </div>
                    </div>

                    {/* Stats */}
                    <div className="col-span-12 md:col-span-6 flex gap-1.5 pl-12 md:pl-0 mt-2 md:mt-0">
                        <Skeleton className="h-8 w-20 rounded bg-white/5" />
                        <Skeleton className="h-8 w-20 rounded bg-white/5" />
                        <Skeleton className="h-8 w-20 rounded bg-white/5" />
                        <Skeleton className="h-8 w-20 rounded bg-white/5" />
                    </div>

                    {/* Score */}
                    <div className="col-span-12 md:col-span-2 flex justify-end">
                        <Skeleton className="h-6 w-16 bg-white/10" />
                    </div>
                </div>
            ))}
        </div>
    )
}
