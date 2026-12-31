"use client"

import { useState } from "react"
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Menu } from "lucide-react"
import { SidebarUi } from "@/components/navigation/sidebar-ui"

interface MobileSidebarProps {
    userProfile: any
}

export function MobileSidebar({ userProfile }: MobileSidebarProps) {
    const [open, setOpen] = useState(false)

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="xl:hidden fixed top-4 left-4 z-[100] bg-background/50 backdrop-blur-md border border-border/50 shadow-lg">
                    <Menu className="h-5 w-5" />
                </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-72 border-r border-border/40 bg-zinc-950/95 backdrop-blur-xl">
                <SheetTitle className="sr-only">Mobile Navigation</SheetTitle>
                <SidebarUi
                    userProfile={userProfile}
                    className="w-full h-full border-none bg-transparent"
                    onNavClick={() => setOpen(false)}
                />
            </SheetContent>
        </Sheet>
    )
}
