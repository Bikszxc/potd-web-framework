import { Skeleton } from "@/components/ui/skeleton";
import { GamerCard } from "@/components/ui/gamer-ui";
import { StickyLayout } from "@/components/ui/sticky-layout";
import { Store, Star, Award, Trophy } from "lucide-react";

export default function StoreLoading() {
    return (
        <div className="container max-w-7xl mx-auto py-8 md:py-12 px-4">
            {/* Page Header Skeleton */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-8 pb-8 border-b border-white/5">
                <div>
                    <div className="flex items-center gap-3 mb-2 text-zinc-700">
                        <Store className="h-8 w-8" />
                        <Skeleton className="h-10 w-48 bg-zinc-800/50" />
                    </div>
                    <Skeleton className="h-5 w-64 bg-zinc-800/30" />
                </div>
                {/* User Profile Skeleton */}
                <div className="flex items-center gap-4 bg-white/5 border border-white/5 p-3 rounded-2xl w-full md:w-auto">
                    <Skeleton className="w-10 h-10 rounded-full bg-zinc-800/50" />
                    <div className="h-8 w-px bg-white/10" />
                    <div className="space-y-2">
                        <Skeleton className="h-3 w-12 bg-zinc-800/30" />
                        <Skeleton className="h-4 w-20 bg-zinc-800/50" />
                    </div>
                    <div className="h-8 w-px bg-white/10" />
                    <div className="space-y-2">
                        <Skeleton className="h-3 w-16 bg-zinc-800/30" />
                        <Skeleton className="h-4 w-24 bg-zinc-800/50" />
                    </div>
                </div>
            </div>

            <StickyLayout
                sidebar={
                    <div className="space-y-6">
                        {/* Milestone Progress Skeleton */}
                        <GamerCard className="p-6">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="p-2 rounded-lg bg-zinc-800/50 text-zinc-700">
                                    <Star className="w-4 h-4" />
                                </div>
                                <div className="space-y-2">
                                    <Skeleton className="h-4 w-32 bg-zinc-800/50" />
                                    <Skeleton className="h-3 w-24 bg-zinc-800/30" />
                                </div>
                            </div>
                            <div className="space-y-4">
                                <div className="flex justify-between">
                                    <Skeleton className="h-4 w-20 bg-zinc-800/50" />
                                    <Skeleton className="h-4 w-24 bg-zinc-800/50" />
                                </div>
                                <Skeleton className="h-4 w-full bg-zinc-800/50 rounded-full" />
                            </div>
                        </GamerCard>

                        {/* Top Donators Skeleton */}
                        <GamerCard className="p-0 overflow-hidden">
                            <div className="p-4 border-b border-white/5 flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-zinc-800/50 text-zinc-700">
                                    <Trophy className="w-4 h-4" />
                                </div>
                                <div className="space-y-1">
                                    <Skeleton className="h-4 w-28 bg-zinc-800/50" />
                                    <Skeleton className="h-2 w-20 bg-zinc-800/30" />
                                </div>
                            </div>
                            <div className="p-2 space-y-1">
                                {[1, 2, 3, 4, 5].map((i) => (
                                    <div key={i} className="flex items-center gap-3 p-3">
                                        <Skeleton className="w-10 h-10 rounded-lg bg-zinc-800/50" />
                                        <div className="flex-1 space-y-2">
                                            <Skeleton className="h-4 w-24 bg-zinc-800/50" />
                                            <Skeleton className="h-3 w-16 bg-zinc-800/30" />
                                        </div>
                                        <Skeleton className="h-6 w-14 bg-zinc-800/50 rounded-md" />
                                    </div>
                                ))}
                            </div>
                        </GamerCard>
                    </div>
                }
            >
                <div className="space-y-12">
                    {/* Recent Purchases Ticker Skeleton */}
                    <div className="w-full h-12 bg-white/5 border-y border-white/5 flex items-center overflow-hidden">
                        <div className="container mx-auto px-4 flex gap-8">
                            {[1, 2, 3, 4].map(i => (
                                <div key={i} className="flex items-center gap-3 shrink-0">
                                    <Skeleton className="w-6 h-6 rounded-full bg-zinc-800/50" />
                                    <Skeleton className="h-4 w-32 bg-zinc-800/50" />
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Categories Skeleton */}
                    {[1, 2].map((cat) => (
                        <div key={cat} className="space-y-8">
                            <div className="flex items-center justify-between">
                                <Skeleton className="h-10 w-full bg-zinc-800/50" />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                                {[1, 2, 3, 4].map((i) => (
                                    <div key={i} className="flex flex-col h-full bg-transparent items-center">
                                        {/* Package Image Skeleton - Optimized for CLS */}
                                        <div className="relative w-3/4 aspect-square mb-4">
                                            <Skeleton className="w-full h-full bg-zinc-800/30 rounded-2xl" />
                                        </div>
                                        {/* Package Footer Skeleton */}
                                        <div className="relative rounded-xl bg-card/60 backdrop-blur-md border border-white/5 p-4 flex flex-col gap-3 items-center w-full max-w-[250px]">
                                            <Skeleton className="h-6 w-20 bg-zinc-800/50" />

                                            {/* Perks Skeleton - Centered */}
                                            <div className="w-full flex flex-col items-center gap-2 py-1">
                                                <Skeleton className="h-2 w-24 bg-zinc-800/30" />
                                                <Skeleton className="h-2 w-16 bg-zinc-800/20" />
                                            </div>

                                            <Skeleton className="h-10 w-full bg-zinc-800/80 rounded-lg" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}

                    {/* Showcase Skeleton */}
                    <div className="mt-20">
                        <div className="flex items-center gap-3 mb-8">
                            <div className="p-2 rounded-xl bg-zinc-800/50 text-zinc-700">
                                <Award className="w-6 h-6" />
                            </div>
                            <div className="space-y-2">
                                <Skeleton className="h-8 w-56 bg-zinc-800/50" />
                                <Skeleton className="h-4 w-72 bg-zinc-800/30" />
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            {[1, 2, 3, 4].map(i => (
                                <GamerCard key={i} className="p-6">
                                    <div className="flex flex-col items-center text-center space-y-4">
                                        <Skeleton className="w-20 h-20 bg-zinc-800/30 rounded-xl" />
                                        <Skeleton className="h-6 w-32 bg-zinc-800/50" />
                                        <Skeleton className="h-12 w-full bg-zinc-800/20" />
                                    </div>
                                </GamerCard>
                            ))}
                        </div>
                    </div>
                </div>
            </StickyLayout>
        </div>
    );
}
