"use client"

import { useRef, useState, useLayoutEffect } from "react"
import { cn } from "@/lib/utils"
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetHeader } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { LayoutList, X } from "lucide-react"

interface LeaderboardLayoutProps {
    children: React.ReactNode
    sidebar: React.ReactNode
}

function useStickyScroll(offsetY = 32) {
    const ref = useRef<HTMLDivElement>(null)
    const [style, setStyle] = useState<React.CSSProperties>({})

    useLayoutEffect(() => {
        const updateSticky = () => {
            if (!ref.current) return
            const height = ref.current.offsetHeight
            const viewportHeight = window.innerHeight

            const HEADER_OFFSET = offsetY
            const BOTTOM_BUMPER = 32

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

export function LeaderboardLayout({ children, sidebar }: LeaderboardLayoutProps) {
    const mainCol = useStickyScroll(32)
    const sidebarCol = useStickyScroll(32)
    const [sheetOpen, setSheetOpen] = useState(false)

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start relative">
            {/* LEFT: Main Content */}
            <div
                ref={mainCol.ref}
                className="lg:col-span-8 xl:col-span-9 space-y-8 self-start relative"
                style={mainCol.style}
            >
                {children}
            </div>

            {/* RIGHT (DESKTOP): Sidebar */}
            <div
                ref={sidebarCol.ref}
                className="hidden lg:block lg:col-span-4 xl:col-span-3 space-y-6 self-start relative"
                style={sidebarCol.style}
            >
                {sidebar}
            </div>

            {/* MOBILE: Floating Action Button & Sheet Drawer */}
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                <SheetTrigger asChild>
                    <Button
                        size="icon"
                        className="lg:hidden fixed bottom-6 right-6 h-14 w-14 rounded-full shadow-2xl z-[100] bg-primary hover:bg-primary/90 text-primary-foreground border-4 border-black/50 overflow-hidden group"
                    >
                        {/* Shimmer Effect */}
                        <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />
                        <LayoutList className="h-6 w-6 group-hover:scale-110 transition-transform" />
                    </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-full sm:max-w-md p-0 bg-card backdrop-blur-3xl border-l border-white/10 flex flex-col h-[100dvh]">
                    <SheetHeader className="p-4 border-b border-white/10 flex-row justify-between items-center bg-black/40">
                        <SheetTitle className="text-sm uppercase tracking-widest text-zinc-400 font-bold m-0 p-0">Leaderboard Data</SheetTitle>
                    </SheetHeader>

                    {/* Content Area with smooth scrolling */}
                    <div className="flex-1 overflow-y-auto overflow-x-hidden p-6 space-y-8 scroll-smooth no-scrollbar pb-24">
                        {sidebar}
                    </div>
                </SheetContent>
            </Sheet>
        </div>
    )
}
