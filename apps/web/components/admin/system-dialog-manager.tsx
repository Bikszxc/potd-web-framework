"use client"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { getSystemDialog } from "@/app/actions/system-dialog-actions"
import { SystemDialogEditor } from "./system-dialog-editor"
import { FileText, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { GamerCard } from "@/components/ui/gamer-ui"
const AVAILABLE_DIALOGS = [
    { key: 'store_faq', label: 'Store FAQ', description: 'Frequently asked questions displayed on the store sidebar.' },
    { key: 'store_tos', label: 'Terms of Service', description: 'Legal terms and conditions for store purchases.' },
]
export function SystemDialogManager() {
    const [selectedKey, setSelectedKey] = useState<string>(AVAILABLE_DIALOGS[0].key)
    const [dialogData, setDialogData] = useState<any>(null)
    const [loading, setLoading] = useState(false)
    useEffect(() => {
        if (selectedKey) {
            fetchDialog(selectedKey)
        }
    }, [selectedKey])
    async function fetchDialog(key: string) {
        setLoading(true)
        const data = await getSystemDialog(key)
        setDialogData(data)
        setLoading(false)
    }
    return (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="md:col-span-1 space-y-2">
                {AVAILABLE_DIALOGS.map((dialog) => (
                    <button
                        key={dialog.key}
                        onClick={() => setSelectedKey(dialog.key)}
                        className={cn(
                            "w-full text-left p-4 rounded-lg border transition-all",
                            selectedKey === dialog.key
                                ? "bg-emerald-500/10 border-emerald-500/50 text-emerald-400"
                                : "bg-white/5 border-white/5 text-zinc-400 hover:bg-white/10 hover:text-zinc-200"
                        )}
                    >
                        <div className="flex items-center gap-2 mb-1">
                            <FileText className="w-4 h-4" />
                            <span className="font-bold text-sm">{dialog.label}</span>
                        </div>
                        <p className="text-[10px] opacity-70 leading-tight">
                            {dialog.description}
                        </p>
                    </button>
                ))}
            </div>
            <div className="md:col-span-3 h-full min-h-[500px]">
                <GamerCard className="p-6 h-full flex flex-col">
                    {loading ? (
                        <div className="flex-1 flex flex-col items-center justify-center min-h-[300px] text-zinc-500">
                            <Loader2 className="w-8 h-8 animate-spin mb-2" />
                            <p className="text-xs font-mono uppercase tracking-widest">Retrieving Data...</p>
                        </div>
                    ) : dialogData ? (
                        <SystemDialogEditor
                            key={selectedKey}
                            dialogKey={selectedKey}
                            initialData={dialogData}
                            onSave={() => fetchDialog(selectedKey)}
                        />
                    ) : (
                        <div className="flex-1 flex items-center justify-center min-h-[300px] text-zinc-500 border border-dashed border-white/10 rounded-xl bg-white/5">
                            <p className="font-mono text-sm uppercase tracking-widest">Select a dialog to initialize transmission</p>
                        </div>
                    )}
                </GamerCard>
            </div>
        </div>
    )
}
