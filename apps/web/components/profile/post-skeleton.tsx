import { Skeleton } from "@/components/ui/skeleton"
import { GamerCard } from "@/components/ui/gamer-ui"

export function PostSkeleton() {
    return (
        <GamerCard className="p-0 border-white/5 bg-card/40 relative flex flex-col">
            {/* Header */}
            <div className="flex items-center gap-3 p-4 border-b border-white/5 bg-white/[0.02]">
                <Skeleton className="h-10 w-10 rounded-full bg-white/5" />
                <div className="flex-1 min-w-0 flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                        <Skeleton className="h-4 w-32 bg-white/5" />
                        <Skeleton className="h-4 w-16 rounded-full bg-white/5" />
                    </div>
                    <Skeleton className="h-3 w-24 bg-white/5" />
                </div>
            </div>

            {/* Content */}
            <div className="p-5 flex-1 space-y-3">
                <Skeleton className="h-4 w-3/4 bg-white/5" />
                <Skeleton className="h-4 w-full bg-white/5" />
                <Skeleton className="h-4 w-5/6 bg-white/5" />
            </div>

            {/* Actions */}
            <div className="px-4 py-3 bg-white/[0.02] border-t border-white/5 flex items-center gap-1">
                <Skeleton className="h-8 flex-1 bg-white/5" />
                <Skeleton className="h-8 flex-1 bg-white/5" />
                <Skeleton className="h-8 flex-1 bg-white/5" />
            </div>

            {/* Decorative Corner */}
            <div className="absolute top-0 right-0 p-2 pointer-events-none">
                <div className="w-2 h-2 border-t border-r border-primary/10" />
            </div>
            <div className="absolute bottom-0 left-0 p-2 pointer-events-none">
                <div className="w-2 h-2 border-b border-l border-primary/10" />
            </div>
        </GamerCard>
    )
}
