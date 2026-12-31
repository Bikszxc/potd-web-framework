"use client"

import { useEffect, useState, useRef } from "react"
import { intervalToDuration } from "date-fns"
import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"

interface SeasonCountdownProps {
    targetDate: string
    className?: string
    refreshOnComplete?: boolean
    onComplete?: () => void
}

export function SeasonCountdown({ targetDate, className, refreshOnComplete, onComplete }: SeasonCountdownProps) {
    const [timeLeft, setTimeLeft] = useState("")
    const router = useRouter()
    const hasRefreshed = useRef(false)

    useEffect(() => {
        const updateTimer = () => {
            const now = new Date()
            const target = new Date(targetDate)

            if (now >= target) {
                setTimeLeft("00d 00h 00m 00s")
                if (!hasRefreshed.current) {
                    hasRefreshed.current = true

                    if (onComplete) {
                        onComplete()
                    } else if (refreshOnComplete) {
                        // Small delay to ensure server clock catches up if slightly desynced
                        setTimeout(() => router.refresh(), 1000)
                    }
                }
                return
            }

            const duration = intervalToDuration({ start: now, end: target })

            const parts = []
            if (duration.years) parts.push(`${duration.years}y`)
            if (duration.months) parts.push(`${duration.months}mo`)

            // Always show days if we have years or month, or if days > 0
            const d = duration.days?.toString().padStart(2, '0') || '00'
            parts.push(`${d}d`)

            const h = duration.hours?.toString().padStart(2, '0') || '00'
            const m = duration.minutes?.toString().padStart(2, '0') || '00'

            parts.push(`${h}h ${m}m`)

            // Only show seconds if we don't have months or years
            if (!duration.years && !duration.months) {
                const s = duration.seconds?.toString().padStart(2, '0') || '00'
                parts.push(`${s}s`)
            }

            setTimeLeft(parts.join(' '))
        }

        updateTimer()
        const interval = setInterval(updateTimer, 1000)
        return () => clearInterval(interval)
    }, [targetDate, refreshOnComplete, onComplete, router])

    // Wait for client mount to show anything to avoid hydration mismatch
    if (!timeLeft) return <span className={cn("inline-block min-w-[120px]", className)} />

    return (
        <span className={cn("font-mono font-bold tabular-nums", className)}>
            {timeLeft}
        </span>
    )
}
