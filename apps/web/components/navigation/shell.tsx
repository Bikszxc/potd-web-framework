"use client"

import { usePathname } from "next/navigation"

interface ShellProps {
    children: React.ReactNode
    sidebar: React.ReactNode
    isVerified?: boolean
}

export function Shell({ children, sidebar, isVerified }: ShellProps) {
    const pathname = usePathname()
    // Only hide sidebar on home if user is NOT verified (showing AuthScreen)
    // Also explicitly force fullscreen globally for the /ping endpoint
    const isAuthScreen = pathname === "/" && !isVerified
    const isFullScreenPage = isAuthScreen || pathname === "/ping"

    if (isFullScreenPage) {
        return (
            <main className="flex-1">
                {children}
            </main>
        )
    }

    return (
        <div className="relative z-10 flex min-h-screen">
            {sidebar}
            <main className="flex-1 ml-0 xl:ml-64 transition-all duration-300">
                {children}
            </main>
        </div>
    )
}
