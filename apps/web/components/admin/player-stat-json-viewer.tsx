"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Code, Loader2 } from "lucide-react";
import { adminFetchCurrentUserStats } from "@/app/actions/pineapple-pass-actions";

export function PlayerStatJsonViewer() {
    const [open, setOpen] = useState(false);
    const [stats, setStats] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const handleOpen = async (isOpen: boolean) => {
        setOpen(isOpen);
        if (isOpen && !stats) {
            setLoading(true);
            const res = await adminFetchCurrentUserStats();
            if (res.success) {
                setStats(res.data);
            } else {
                setError(res.error || "Failed to load stats.");
            }
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" size="icon" className="h-9 w-9 bg-zinc-900 border-zinc-700 hover:bg-zinc-800 hover:text-yellow-400 text-yellow-500 shrink-0 transition-colors shadow-sm" title="View your raw JSON stats">
                    <Code className="w-4 h-4" />
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[700px] bg-zinc-950 border-white/10 text-white max-h-[85vh] flex flex-col z-[99999]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-xl font-bold">
                        <Code className="w-5 h-5 text-yellow-500" /> Your Live Zomboid Stats Payload
                    </DialogTitle>
                    <DialogDescription className="text-zinc-400 text-sm mt-2">
                        This is the raw <code className="text-zinc-300 font-mono bg-zinc-800 px-1 rounded">data</code> payload from your current character. Use the property paths here to map your custom requirements.
                        For example, to track the number of zombie kills, look for the <code className="text-zinc-300 font-mono bg-zinc-800 px-1 rounded">kills</code> object and its inner <code className="text-zinc-300 font-mono bg-zinc-800 px-1 rounded">zombies</code> property. In the input box, you would type: <code className="text-yellow-500 font-mono bg-yellow-500/10 px-1.5 py-0.5 rounded font-black tracking-widest">kills.zombies</code>.
                    </DialogDescription>
                </DialogHeader>
                <div className="flex-1 overflow-auto bg-black border border-white/5 rounded-xl p-4 mt-2 custom-scrollbar shadow-inner relative">
                    {loading ? (
                        <div className="flex justify-center items-center h-40">
                            <Loader2 className="w-8 h-8 animate-spin text-zinc-500" />
                        </div>
                    ) : error ? (
                        <div className="text-red-400 text-sm text-center py-10 font-bold bg-red-500/10 rounded-lg">{error}</div>
                    ) : (
                        <pre className="text-xs text-green-400/90 font-mono whitespace-pre-wrap leading-relaxed">
                            {JSON.stringify(stats, null, 2)}
                        </pre>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
