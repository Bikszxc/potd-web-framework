"use client"

import { siteConfig } from "@/lib/site-config"
import { useEffect, useState } from "react"
import { getServerStatus } from "@/app/actions/server-query"
import { GamerCard } from "@/components/ui/gamer-ui"
import { Server, Users, Activity, ExternalLink, Shield, ShieldAlert, Copy, Check, RefreshCw } from "lucide-react"

const measureClientPing = async (url: string, samples = 3): Promise<number | null> => {
    const results: number[] = []

    // We ping the dedicated HTTPS ping endpoint for true latency measurement
    for (let i = 0; i < samples; i++) {
        const start = performance.now()
        try {
            const controller = new AbortController()
            const timeoutId = setTimeout(() => controller.abort(), 1000)

            await fetch(url, {
                cache: 'no-store',
                signal: controller.signal
            })

            clearTimeout(timeoutId)
            results.push(performance.now() - start)
        } catch (error) {
            // If the ping server is offline or unreachable, return null
            return null
        }
    }

    if (results.length === 0) return null

    // Drop the first sample to account for the initial TCP/HTTP connection overhead
    const trimmed = results.length > 1 ? results.slice(1) : results
    const avg = trimmed.reduce((a, b) => a + b, 0) / trimmed.length

    // Because we are explicitly receiving a 200 OK response from a dedicated ping server, 
    // there is no need for fake mathematical subtractions. The raw time is our ping!
    return Math.floor(avg)
}

const NODES = siteConfig.nodes

const getPingColor = (ping: number | null) => {
    if (ping === null) return "text-zinc-300"
    if (ping < 60) return "text-emerald-500"
    if (ping < 120) return "text-amber-500"
    return "text-red-500"
}

export function ServerStatus() {
    const [status, setStatus] = useState<any>(null)
    const [pings, setPings] = useState<Record<string, number | null>>({})
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [copiedIp, setCopiedIp] = useState<string | null>(null)

    const fetchStatus = async () => {
        setLoading(true)
        const result = await getServerStatus()
        if (result.success) {
            setStatus(result.data)
            setError(null)

            // Clear old pings before recalculating
            setPings({})

            // Calculate client pings for all IPs in parallel using secure endpoints
            NODES.forEach(async (node) => {
                // Without a ping address the main server keeps the value GameDig measured
                if (!node.pingUrl) return
                const ping = await measureClientPing(node.pingUrl)
                setPings(prev => ({ ...prev, [node.ip]: ping }))
            })
        } else {
            setError(result.error || "Offline")
        }
        setLoading(false)
    }

    useEffect(() => {
        fetchStatus()
        // Removed polling: user will manually refresh via button
    }, [])

    const handleCopy = (ip: string) => {
        navigator.clipboard.writeText(ip)
        setCopiedIp(ip)
        setTimeout(() => setCopiedIp(null), 2000)
    }

    // Determine the IP with the lowest ping for the 'Recommended' badge
    let lowestPingIp: string | null = null
    if (pings && Object.keys(pings).length > 0) {
        let lowest = Infinity
        for (const node of NODES) {
            const nodePing = pings[node.ip] !== undefined ? pings[node.ip] : (!node.isProxy ? status?.ping : null)
            if (nodePing !== null && nodePing < lowest) {
                lowest = nodePing
                lowestPingIp = node.ip
            }
        }
    }

    if (loading && !status) {
        return (
            <GamerCard className="p-6">
                <div className="flex items-center gap-3 mb-6">
                    <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500 animate-pulse">
                        <Server className="h-5 w-5" />
                    </div>
                    <div className="space-y-2">
                        <div className="h-4 w-32 bg-zinc-800 rounded animate-pulse" />
                        <div className="h-3 w-20 bg-zinc-800/50 rounded animate-pulse" />
                    </div>
                </div>
                <div className="space-y-4">
                    <div className="h-8 w-24 bg-zinc-800 rounded animate-pulse" />
                    <div className="h-3 w-full bg-zinc-800/50 rounded animate-pulse" />
                </div>
            </GamerCard>
        )
    }

    if (error || !status) {
        return (
            <GamerCard className="p-6 border-red-500/20">
                <div className="flex items-center gap-3 mb-4">
                    <div className="p-2 rounded-lg bg-red-500/10 text-red-500">
                        <ShieldAlert className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="font-bold text-white leading-none">Server Offline</h3>
                        <p className="text-[10px] text-red-500 uppercase tracking-widest mt-1">Connection Lost</p>
                    </div>
                </div>
                <p className="text-xs text-zinc-500 font-mono italic">
                    {siteConfig.mainNode ? `Lost signal from sector IP: ${siteConfig.mainNode.ip}.` : "No game server is configured."}
                </p>
            </GamerCard>
        )
    }

    return (
        <GamerCard className="p-6 relative overflow-hidden group">
            {/* Background Glow */}
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-emerald-500/5 rounded-full blur-3xl group-hover:bg-emerald-500/10 transition-colors" />

            <div className="flex items-center justify-between mb-6 relative">
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.1)]">
                        <Server className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="font-bold text-white leading-none">Main Server</h3>
                        <p className="text-[10px] text-emerald-500 uppercase tracking-widest mt-1 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Live Signal
                        </p>
                    </div>
                </div>

                <button
                    onClick={fetchStatus}
                    disabled={loading}
                    className="p-2 rounded-lg bg-white/5 hover:bg-emerald-500/20 text-zinc-400 hover:text-emerald-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed group/refresh"
                    title="Refresh Ping"
                >
                    <RefreshCw className={`h-4 w-4 ${loading && status ? 'animate-spin text-emerald-500' : 'group-hover/refresh:rotate-180 transition-transform duration-500'}`} />
                </button>
            </div>

            <div className="space-y-6 relative">
                <div>
                    <div className="flex items-end justify-between mb-2">
                        <div className="flex items-center gap-2">
                            <Users className="h-4 w-4 text-zinc-400" />
                            <span className="text-sm font-bold text-zinc-200">Survivors</span>
                        </div>
                        <span className="text-xl font-bold text-white font-mono">
                            {status.numplayers}<span className="text-zinc-500 text-sm">/{status.maxplayers}</span>
                        </span>
                    </div>
                    {/* Progress Bar */}
                    <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden border border-white/5">
                        <div
                            className="h-full bg-gradient-to-r from-emerald-600 to-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.3)] transition-all duration-1000"
                            style={{ width: `${(status.numplayers / status.maxplayers) * 100}%` }}
                        />
                    </div>
                </div>

                {/* Connection Nodes */}
                <div className="pt-4 border-t border-white/5">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-[10px] text-zinc-500 uppercase tracking-tighter block">Connection Nodes</span>
                        <div className="flex items-center gap-1.5">
                            <Activity className="h-3 w-3 text-zinc-500" />
                            <span className="text-[10px] font-mono text-zinc-400 bg-white/5 px-2 py-0.5 rounded">PORT {siteConfig.gamePort}</span>
                        </div>
                    </div>
                    <div className="space-y-2">
                        {NODES.map((node) => {
                            // If GameDig is available, use it as fallback ONLY for the main IP until client ping finishes. 
                            const nodePing = pings[node.ip] !== undefined
                                ? pings[node.ip]
                                : (!node.isProxy ? status?.ping : null)

                            const isRecommended = node.ip === lowestPingIp

                            return (
                                <div key={node.ip} className={`relative flex items-center justify-between p-2.5 rounded-lg transition-all duration-300 group/node border ${isRecommended ? 'bg-emerald-500/10 border-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.05)]' : 'bg-black/20 border-white/5 hover:border-emerald-500/20'}`}>
                                    {isRecommended && (
                                        <div className="absolute -top-2.5 right-4 bg-emerald-500 text-black text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full shadow-[0_0_10px_rgba(16,185,129,0.3)]">
                                            Recommended
                                        </div>
                                    )}

                                    <div>
                                        <span className="text-xs font-bold text-white block">{node.label}</span>
                                        <span className="text-[11px] font-mono text-zinc-400">{node.ip}</span>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="text-right">
                                            <span className="text-[10px] font-mono text-zinc-500 block">PING</span>
                                            <span className={`text-xs font-bold ${getPingColor(nodePing)}`}>
                                                {nodePing !== null ? nodePing : '--'}ms
                                            </span>
                                        </div>
                                        <button
                                            onClick={() => handleCopy(node.ip)}
                                            className="p-1.5 rounded-md bg-white/5 hover:bg-emerald-500/20 hover:text-emerald-500 text-zinc-400 transition-colors"
                                            title="Copy IP"
                                        >
                                            {copiedIp === node.ip ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                                        </button>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>

                <div className="pt-4 border-t border-white/5">
                    <p className="text-[11px] text-zinc-400 leading-relaxed italic">
                        If you are having connectivity issues with the Main IP, you can use a Proxy IP. Please note that the browser ping calculation is not 100% accurate but is still viable. For the most accurate ping, try adding these IPs to your Project Zomboid server browser.
                    </p>
                </div>
            </div>
        </GamerCard>
    )
}
