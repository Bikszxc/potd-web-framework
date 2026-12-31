"use client"

import { useRef, useState, useLayoutEffect } from "react"
import { cn } from "@/lib/utils"

function useStickyScroll(offsetY = 32) {
    const ref = useRef<HTMLDivElement>(null)
    const [style, setStyle] = useState<React.CSSProperties>({})

    useLayoutEffect(() => {
        const updateSticky = () => {
            if (!ref.current) return
            const height = ref.current.offsetHeight
            const viewportHeight = window.innerHeight

            const HEADER_OFFSET = offsetY
            const BOTTOM_BUMPER = 110

            // Magic Formula:
            // If short: Stick to Top (Header Offset)
            // If tall: Stick to "Bottom" relative to viewport (by setting Top to negative offset)
            const calculatedTop = Math.min(
                HEADER_OFFSET,
                viewportHeight - height - BOTTOM_BUMPER
            )

            setStyle({
                position: 'sticky',
                top: `${calculatedTop}px`,
            })
        }

        // Observer for content height changes (e.g. data loading)
        const observer = new ResizeObserver(updateSticky)
        if (ref.current) {
            observer.observe(ref.current)
        }

        window.addEventListener('resize', updateSticky)
        // Initial sync
        updateSticky()

        return () => {
            observer.disconnect()
            window.removeEventListener('resize', updateSticky)
        }
    }, [offsetY])

    return { ref, style }
}

interface StickyLayoutProps {
    children: React.ReactNode
    sidebar: React.ReactNode
    mainClassName?: string
    sidebarClassName?: string
    offsetY?: number
}

export function StickyLayout({
    children,
    sidebar,
    mainClassName = "lg:col-span-9",
    sidebarClassName = "lg:col-span-3",
    offsetY = 100 // Default for store/leaderboard pages with headers
}: StickyLayoutProps) {
    const mainCol = useStickyScroll(offsetY)
    const sidebarCol = useStickyScroll(offsetY)

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start relative">
            {/* LEFT: Main Content */}
            <div
                ref={mainCol.ref}
                className={cn("space-y-8 self-start relative", mainClassName)}
                style={mainCol.style}
            >
                {children}
            </div>

            {/* RIGHT: Sidebar */}
            <div
                ref={sidebarCol.ref}
                className={cn("space-y-8 self-start relative", sidebarClassName)}
                style={sidebarCol.style}
            >
                {sidebar}
            </div>
        </div>
    )
}
