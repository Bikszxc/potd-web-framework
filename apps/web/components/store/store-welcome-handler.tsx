"use client"

import { useEffect, useState } from "react"
import { StoreWelcomeDialog } from "./store-welcome-dialog"

export function StoreWelcomeHandler() {
    const [isOpen, setIsOpen] = useState(false)

    useEffect(() => {
        // Open on mount only if not suppressed
        const isSuppressed = localStorage.getItem('store-welcome-suppressed')
        if (!isSuppressed) {
            setIsOpen(true)
        }
    }, [])

    return (
        <StoreWelcomeDialog
            isOpen={isOpen}
            onOpenChange={setIsOpen}
        />
    )
}
