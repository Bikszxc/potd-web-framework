import { Skeleton } from "@/components/ui/skeleton"

export function LeaderboardSkeleton() {
    return (
        <div className="min-h-screen text-white relative overflow-hidden">
            <div className="relative container mx-auto px-4 py-8 max-w-7xl">

                {/* Hero Header Skeleton */}
                <div className="flex flex-col md:flex-row items-center justify-between gap-6 mb-12">
                    <div className="text-center md:text-left space-y-3">
                        <div className="flex items-center justify-center md:justify-start gap-3">
                            <Skeleton className="h-8 w-8 rounded-lg bg-white/10" />
                            <Skeleton className="h-10 w-48 bg-white/10" />
                        </div>
                        <Skeleton className="h-4 w-64 bg-white/5 mx-auto md:mx-0" />
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* LEFT: Main Content */}
                    <div className="lg:col-span-9 space-y-8">

                        {/* Nav Skeleton */}
                        <div className="flex items-center p-1 rounded-xl bg-card/40 border border-white/5 mb-8 w-full h-12">
                            <Skeleton className="flex-1 h-full rounded-lg bg-white/5 mx-1" />
                            <Skeleton className="flex-1 h-full rounded-lg bg-white/5 mx-1" />
                            <Skeleton className="flex-1 h-full rounded-lg bg-white/5 mx-1" />
                        </div>

                        {/* Your Placement Skeleton */}
                        <div className="space-y-2">
                            <Skeleton className="h-4 w-32 bg-emerald-500/20 rounded ml-1" />
                            <div className="w-full h-20 rounded-xl bg-white/5 border border-white/5 animate-pulse" />
                        </div>

                        {/* Controls Skeleton */}
                        <div className="flex flex-col md:flex-row items-center justify-between py-4 border-b border-white/5 gap-4">
                            <Skeleton className="h-10 w-32 bg-white/5 rounded" />
                            <Skeleton className="h-12 w-full md:w-48 bg-white/5 rounded" />
                        </div>

                        {/* List Skeleton */}
                        <div className="space-y-2">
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
                    </div>

                    {/* RIGHT: Sidebar Skeleton */}
                    <div className="lg:col-span-3 space-y-6">
                        {/* Season Status */}
                        <div className="rounded-xl border border-emerald-500/20 bg-emerald-950/10 p-4 h-32 space-y-3">
                            <Skeleton className="h-5 w-32 bg-emerald-500/20" />
                            <Skeleton className="h-8 w-48 bg-emerald-500/20" />
                            <Skeleton className="h-4 w-24 bg-emerald-500/20" />
                        </div>

                        {/* Rewards */}
                        <div className="rounded-xl border border-white/5 bg-black/40 p-1 h-64">
                            <Skeleton className="w-full h-full rounded-lg bg-white/5" />
                        </div>

                        {/* Global Stats */}
                        <div className="rounded-xl border border-white/5 bg-black/40 p-4 space-y-4">
                            <Skeleton className="h-5 w-full bg-white/10" />
                            <div className="space-y-2">
                                <Skeleton className="h-12 w-full bg-white/5 rounded" />
                                <Skeleton className="h-12 w-full bg-white/5 rounded" />
                                <Skeleton className="h-12 w-full bg-white/5 rounded" />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
