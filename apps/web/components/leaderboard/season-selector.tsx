"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { format } from "date-fns"
import { cn } from "@/lib/utils"

export function SeasonSelector({ seasons, currentSeasonId, className }: { seasons: any[], currentSeasonId: string, className?: string }) {
    const router = useRouter()
    const searchParams = useSearchParams()

    const handleSeasonChange = (value: string) => {
        const params = new URLSearchParams(searchParams.toString())
        if (value === 'all-time') {
            params.set('season', 'all-time')
        } else {
            params.set('season', value)
        }
        params.delete('page')
        router.push(`/leaderboards?${params.toString()}`)
    }

    // Helper to get consistent formatting
    const getSubtext = (s: any) => {
        if (s.is_active) return "(LIVE)"
        if (s.start_at) {
            const start = format(new Date(s.start_at), 'MMM d, yyyy')
            const end = s.end_at ? format(new Date(s.end_at), 'MMM d, yyyy') : '???'
            return `${start} - ${end}`
        }
        return ""
    }

    return (
        <div className={cn(className)}>
            <Select
                value={currentSeasonId || 'all-time'}
                onValueChange={handleSeasonChange}
            >
                <SelectTrigger className="w-full bg-black/40 border-white/10 text-white font-mono uppercase tracking-wider h-12 py-1 [&>span]:flex-1 [&>span]:text-right [&>span]:pr-2 ">
                    <SelectValue placeholder="Select Season" />
                </SelectTrigger>

                <SelectContent className="bg-slate-900/80 backdrop-blur-md border-white/10 text-white max-h-[300px]">
                    <SelectItem value="all-time" className="py-3 cursor-pointer focus:bg-white/10 focus:text-white data-[state=checked]:bg-white/5 border-b border-white/5 last:border-0 pl-4 w-full">
                        <div className="flex flex-row items-baseline justify-end gap-2 text-right w-full">
                            <span className="font-bold text-yellow-500 text-xs md:text-sm leading-none">All Time Records</span>
                        </div>
                    </SelectItem>

                    {seasons.map((s) => {
                        const subtext = getSubtext(s)
                        return (
                            <SelectItem key={s.id} value={s.id} className="py-3 cursor-pointer focus:bg-white/10 focus:text-white data-[state=checked]:bg-white/5 border-b border-white/5 last:border-0 pl-4 w-full">
                                <div className="flex flex-row items-baseline justify-end gap-2 text-right w-full">
                                    <span className={cn("font-bold text-xs leading-none md:text-sm", s.is_active ? "text-emerald-500" : "text-white")}>
                                        {s.name}
                                    </span>
                                    <span className={cn("text-[10px] font-mono font-normal leading-none uppercase tracking-wide hidden md:block", s.is_active ? "text-emerald-500/70" : "text-zinc-500")}>
                                        {subtext}
                                    </span>
                                </div>
                            </SelectItem>
                        )
                    })}
                </SelectContent>
            </Select>
        </div>
    )
}
