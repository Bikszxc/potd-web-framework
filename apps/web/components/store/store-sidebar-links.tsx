"use client"

import { GamerCard } from "@/components/ui/gamer-ui"
import { Button } from "@/components/ui/button"
import { ContentDialog } from "@/components/ui/content-dialog"
import { HelpCircle, FileText, Info } from "lucide-react"

export function StoreSidebarLinks() {
    return (
        <GamerCard className="p-6">
            <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500">
                    <Info className="w-4 h-4" />
                </div>
                <div>
                    <h3 className="font-bold text-white leading-none">Information</h3>
                    <p className="text-[10px] text-emerald-500/80 uppercase tracking-widest mt-1 font-bold">Store & Policy</p>
                </div>
            </div>

            <div className="space-y-2">
                <ContentDialog
                    dialogKey="store_faq"
                    trigger={
                        <Button variant="ghost" className="w-full justify-start text-zinc-300 hover:text-white hover:bg-white/5 border border-transparent hover:border-white/5 h-10">
                            <HelpCircle className="w-4 h-4 mr-2 text-emerald-500" />
                            Store FAQ
                        </Button>
                    }
                />

                <ContentDialog
                    dialogKey="store_tos"
                    trigger={
                        <Button variant="ghost" className="w-full justify-start text-zinc-300 hover:text-white hover:bg-white/5 border border-transparent hover:border-white/5 h-10">
                            <FileText className="w-4 h-4 mr-2 text-emerald-500" />
                            Terms of Service
                        </Button>
                    }
                />
            </div>
        </GamerCard>
    )
}
