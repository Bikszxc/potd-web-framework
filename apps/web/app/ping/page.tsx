"use client"

import { siteConfig } from "@/lib/site-config"
import { useState, useEffect } from "react"
import { Activity, Server, RefreshCw, ShieldCheck, Globe, CheckCircle2, Copy, Check, Waypoints, Wifi, Eye, EyeOff } from "lucide-react"
import { logPingPreference, getRegionalPingStats } from "@/app/actions/ping-actions"

const NODES = siteConfig.nodes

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

    return Math.floor(avg)
}

const getPingColor = (ping: number | null) => {
    if (ping === null) return "text-zinc-500"
    if (ping < 60) return "text-emerald-500"
    if (ping < 120) return "text-amber-500"
    return "text-red-500"
}

export default function PingPage() {
    const [pings, setPings] = useState<Record<string, number | null>>({})
    const [loading, setLoading] = useState(true)
    const [copiedIp, setCopiedIp] = useState<string | null>(null)
    const [ispInfo, setIspInfo] = useState<{ isp: string, ip: string, location: string } | null>(null)
    const [showIp, setShowIp] = useState(false)
    const [regionalStats, setRegionalStats] = useState<{ ispPreferred: string | null, locPreferred: string | null, ispCount: number, locCount: number } | null>(null)

    const fetchIspInfo = async () => {
        try {
            const res = await fetch('https://ipapi.co/json/')
            const data = await res.json()
            const isp = data.org || "Unknown ISP"
            const location = data.city && data.country_name ? `${data.city}, ${data.country_name}` : "Unknown Location"
            setIspInfo({
                isp,
                ip: data.ip || "Unknown IP",
                location
            })

            // Simultaneously fetch real-time community routing preferences!
            const stats = await getRegionalPingStats(isp, location)
            setRegionalStats(stats)

        } catch (error) {
            console.error("Failed to fetch ISP info:", error)
        }
    }

    const runDiagnostics = async () => {
        setLoading(true)
        setPings({})

        // Calculate client pings for all IPs in parallel
        await Promise.all(NODES.map(async (node) => {
            const ping = node.pingUrl ? await measureClientPing(node.pingUrl) : null
            setPings(prev => ({ ...prev, [node.ip]: ping }))
        }))

        setLoading(false)
    }

    useEffect(() => {
        fetchIspInfo()
        runDiagnostics()
    }, [])

    const handleCopy = (ip: string) => {
        navigator.clipboard.writeText(ip)
        setCopiedIp(ip)
        setTimeout(() => setCopiedIp(null), 2000)

        // Asynchronously log their confirmed selection so other players get solid stats
        if (ispInfo) {
            logPingPreference(ip, ispInfo.isp, ispInfo.location)
        }
    }

    // Determine the IP with the lowest ping for the 'Recommended' badge
    let lowestPingIp: string | null = null
    if (Object.keys(pings).length > 0) {
        let lowest = Infinity
        for (const node of NODES) {
            const nodePing = pings[node.ip]
            if (nodePing !== undefined && nodePing !== null && nodePing < lowest) {
                lowest = nodePing
                lowestPingIp = node.ip
            }
        }
    }

    return (
        <div className="min-h-screen text-white selection:bg-emerald-500/30 font-sans px-4 py-12 md:py-24 flex flex-col items-center">
            {/* Header Area */}
            <div className="max-w-3xl w-full text-center mb-12 relative">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none" />

                <div className="inline-flex items-center justify-center p-2.5 bg-card border border-white/5 rounded-2xl mb-8 relative group">
                    <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/20 to-transparent rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                    <img src={siteConfig.logo} alt={siteConfig.name} className="w-10 h-10 object-contain drop-shadow-lg" />
                </div>

                <h1 className="text-4xl md:text-5xl lg:text-6xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-b from-white to-white/60 mb-6">
                    Network Diagnostics
                </h1>

                <p className="text-zinc-400 max-w-lg mx-auto text-sm md:text-base leading-relaxed tracking-wide">
                    Analyze your connection quality to the <span className="text-yellow-400 font-bold">{siteConfig.name}</span> server clusters. The system will automatically highlight the optimal route for your current location.
                </p>
            </div>

            {/* Diagnostics Container */}
            <div className="max-w-3xl w-full">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 px-1">
                    <div>
                        <h2 className="text-xl font-bold text-white flex items-center gap-2 tracking-tight">
                            <Globe className="w-5 h-5 text-emerald-500" />
                            Connection Nodes
                        </h2>
                    </div>

                    <button
                        onClick={runDiagnostics}
                        disabled={loading}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white/5 hover:bg-emerald-500/10 text-white border border-white/10 hover:border-emerald-500/30 rounded-xl transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed group"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-500' : 'group-hover:rotate-180 transition-transform duration-500 text-zinc-400'}`} />
                        <span className="text-xs font-bold uppercase tracking-widest">{loading ? 'Scanning...' : 'Run New Test'}</span>
                    </button>
                </div>

                {/* ISP Container */}
                <div className="mb-6 p-4 rounded-xl bg-card/50 border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-blue-500/10 text-blue-400 rounded-lg shrink-0">
                            <Wifi className="w-5 h-5" />
                        </div>
                        <div>
                            <span className="block text-[10px] text-zinc-500 font-bold uppercase tracking-widest mb-0.5">Your Network</span>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-bold text-white">{ispInfo ? ispInfo.isp : "Detecting ISP..."}</span>
                                {ispInfo && (
                                    <div className="flex items-center gap-1.5 ml-1">
                                        <span className="text-[11px] font-mono text-zinc-500 tracking-widest bg-card px-1.5 py-0.5 rounded border border-white/5">
                                            {showIp ? ispInfo.ip : "••••••••••"}
                                        </span>
                                        <button
                                            onClick={() => setShowIp(!showIp)}
                                            className="text-zinc-600 hover:text-white transition-colors p-1 rounded hover:bg-white/5"
                                            title={showIp ? "Hide IP" : "Reveal IP"}
                                        >
                                            {showIp ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                        </button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                    {ispInfo && (
                        <div className="text-left sm:text-right">
                            <span className="block text-[10px] text-zinc-500 font-bold uppercase tracking-widest mb-0.5">Detected Region</span>
                            <span className="text-sm font-bold text-zinc-300">{ispInfo.location}</span>
                        </div>
                    )}
                </div>

                <div className="grid gap-4 relative">
                    {/* Floating vertical connective line behind nodes */}
                    <div className="absolute left-10 top-8 bottom-8 w-px bg-white/5 hidden sm:block pointer-events-none" />

                    {NODES.map((node) => {
                        const ping = pings[node.ip]
                        const isRecommended = node.ip === lowestPingIp && ping !== null

                        return (
                            <div
                                key={node.ip}
                                className={`relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between p-5 md:p-6 rounded-2xl border transition-all duration-500 ${isRecommended
                                    ? 'bg-emerald-500/10 border-emerald-500/30 shadow-[0_0_40px_rgba(16,185,129,0.1)] scale-[1.01] z-10'
                                    : 'bg-card/40 border-white/5 hover:border-white/10 hover:bg-card/80 z-0'
                                    }`}
                            >
                                {/* Diagonal gradient overlay for recommended */}
                                {isRecommended && (
                                    <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/5 to-transparent pointer-events-none" />
                                )}

                                <div className="flex items-start sm:items-center gap-5 mb-6 sm:mb-0 relative z-10">
                                    <div className={`p-4 rounded-xl flex-shrink-0 transition-colors duration-300 relative ${isRecommended ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'bg-card text-zinc-500 border border-white/5'
                                        }`}>
                                        {node.isProxy ? (
                                            <>
                                                <Waypoints className="w-6 h-6" />
                                                <div className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black border-2 ${isRecommended ? 'bg-black text-emerald-400 border-emerald-500' : 'bg-blue-300/30 text-zinc-300 border-card'}`}>
                                                    {node.proxyNum}
                                                </div>
                                            </>
                                        ) : (
                                            <Server className="w-6 h-6" />
                                        )}
                                    </div>

                                    <div>
                                        <div className="flex items-center gap-2.5 mb-1.5">
                                            <h3 className={`font-bold text-lg md:text-xl tracking-tight transition-colors ${isRecommended ? 'text-emerald-400' : 'text-zinc-200'}`}>
                                                {node.label}
                                            </h3>
                                            {isRecommended && (
                                                <span className="inline-flex items-center gap-1 bg-emerald-500/20 text-emerald-400 text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border border-emerald-500/20">
                                                    <CheckCircle2 className="w-3 h-3" />
                                                    Optimal
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-3 text-sm">
                                            <div className="flex items-center gap-1">
                                                <span className="font-mono text-zinc-300 tracking-wider bg-card px-2 py-0.5 rounded border border-white/5">
                                                    {node.ip}
                                                </span>
                                                <span className="text-zinc-600 font-bold">:</span>
                                                <span className="font-mono text-zinc-400 tracking-wider bg-card px-2 py-0.5 rounded border border-white/5">
                                                    {siteConfig.gamePort}
                                                </span>
                                            </div>
                                            <span className="text-zinc-700 hidden sm:inline">•</span>
                                            <span className="text-zinc-500 uppercase tracking-widest text-[10px] font-bold">
                                                {node.isProxy ? "Optimized Route" : "Direct Connection"}
                                            </span>

                                            {/* Dynamic Real-Time Telemetry Tags */}
                                            <div className="flex flex-wrap gap-2 pt-1">
                                                {regionalStats?.ispPreferred === node.ip && regionalStats.ispCount > 0 && (
                                                    <span className="inline-flex items-center gap-1.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded shadow-sm text-[9px] font-bold uppercase tracking-widest whitespace-nowrap" title={`Most popular route for players using ${ispInfo?.isp}`}>
                                                        <Activity className="w-3 h-3" />
                                                        Preferred by <span className="text-white/80">{ispInfo?.isp}</span> players
                                                    </span>
                                                )}
                                                {regionalStats?.locPreferred === node.ip && regionalStats.locCount > 0 && (
                                                    <span className="inline-flex items-center gap-1.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2 py-0.5 rounded shadow-sm text-[9px] font-bold uppercase tracking-widest whitespace-nowrap" title={`Most popular route for players in ${ispInfo?.location}`}>
                                                        <Globe className="w-3 h-3" />
                                                        Regional Choice: <span className="text-white/80">{ispInfo?.location}</span>
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between sm:justify-end gap-6 sm:w-1/3 relative z-10">
                                    <div className="text-left sm:text-right flex-grow sm:flex-grow-0">
                                        <span className="block text-[10px] text-zinc-500 font-bold uppercase tracking-widest mb-1">
                                            Latency
                                        </span>
                                        {ping === undefined ? (
                                            <div className="h-8 w-16 bg-card rounded animate-pulse sm:ml-auto" />
                                        ) : (
                                            <div className="flex items-baseline gap-1 sm:justify-end">
                                                <span className={`text-3xl md:text-4xl font-black tabular-nums tracking-tighter ${getPingColor(ping)}`}>
                                                    {ping !== null ? ping : '--'}
                                                </span>
                                                <span className="text-sm font-bold text-zinc-600">ms</span>
                                            </div>
                                        )}
                                    </div>

                                    <button
                                        onClick={() => handleCopy(node.ip)}
                                        className={`flex-shrink-0 flex items-center justify-center w-12 h-12 rounded-xl border transition-all duration-300 ${isRecommended
                                            ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/30'
                                            : 'bg-blue-200/20 border-white/5 hover:border-white/10 text-zinc-400 hover:text-white'
                                            }`}
                                        title="Copy IP Address"
                                    >
                                        {copiedIp === node.ip ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
                                    </button>
                                </div>
                            </div>
                        )
                    })}
                </div>

                {/* Educational / Info Panel */}
                <div className="mt-8 relative overflow-hidden bg-gradient-to-br from-emerald-500/5 to-card/60 border border-emerald-500/10 rounded-2xl p-6 sm:p-8">
                    <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
                        <ShieldCheck className="w-32 h-32 text-emerald-500" />
                    </div>

                    <div className="flex items-start gap-4 relative z-10">
                        <div className="p-2.5 bg-emerald-500/10 rounded-lg text-emerald-400 flex-shrink-0 border border-emerald-500/20">
                            <ShieldCheck className="w-5 h-5" />
                        </div>
                        <div>
                            <h4 className="text-emerald-300 font-bold mb-2 tracking-tight">Why use Proxy Nodes?</h4>
                            <p className="text-zinc-400 text-sm leading-relaxed max-w-xl">
                                Internet Service Providers (ISPs) often take inefficient routes to reach the Main Server. Proxy nodes act as premium routing highways. If you experience packet loss or rubberbanding on the Main IP, connecting through a Proxy forces your traffic over enterprise Anycast backbone networks, heavily stabilizing your connection.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
