"use client"

import { useState } from "react"
import { Sheet, SheetContent, SheetTrigger, SheetTitle, SheetHeader } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { LayoutList, X } from "lucide-react"

interface FeedSidebarWrapperProps {
    children: React.ReactNode
}

export function FeedSidebarWrapper({ children }: FeedSidebarWrapperProps) {
    const [sheetOpen, setSheetOpen] = useState(false)

    return (
        <>
            {/* DESKTOP VIEW */}
            <div className="hidden lg:block lg:col-span-4 self-start relative">
                {children}
            </div>

            {/* MOBILE VIEW (FAB + Drawer) */}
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
                        <SheetTitle className="text-sm uppercase tracking-widest text-zinc-400 font-bold m-0 p-0">Zone Intel</SheetTitle>
                    </SheetHeader>

                    {/* Content Area with smooth scrolling */}
                    <div className="flex-1 overflow-y-auto overflow-x-hidden p-6 space-y-8 scroll-smooth no-scrollbar pb-24">
                        {children}
                    </div>
                </SheetContent>
            </Sheet>
        </>
    )
}
