"use client"

import { AlertTriangle } from "lucide-react"

export function StoreStatusOverride() {
    return (
        <div className="w-full bg-amber-500/10 border-b border-amber-500/20 px-4 py-2 flex items-center justify-center gap-2 text-amber-500 text-xs font-bold uppercase tracking-widest animate-in slide-in-from-top-2">
            <AlertTriangle className="w-4 h-4" />
            <span>Store Offline Mode (Admin View Enabled)</span>
        </div>
    )
}
