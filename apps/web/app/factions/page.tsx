import { createClient } from "@/utils/supabase/server"
import { FactionCard } from "@/components/factions/faction-card"
import { Search, Shield, Globe, Users } from "lucide-react"
import { GamerCard } from "@/components/ui/gamer-ui"
import { FactionSearch } from "@/components/factions/faction-search"

export const metadata = {
    title: "Factions | Project Zomboid",
    description: "Browse active factions in the Project Zomboid server.",
}

export default async function FactionsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
    const supabase = await createClient()
    const { q: query } = await searchParams

    const { data: factions, error } = await supabase.rpc("get_factions_overview_v2", {
        limit_count: 100,
        offset_count: 0,
        search_query: query
    })

    const { data: { user } } = await supabase.auth.getUser()
    let factionAlert = null

    if (user) {
        const { data: status } = await supabase.rpc("get_user_faction_registration_status", {
            user_id_param: user.id
        })

        // Status checks: has_faction=true, is_registered=false
        if (status && status[0]?.has_faction && !status[0]?.is_registered) {
            const factionName = status[0].faction_name
            factionAlert = (
                <div className="mb-8 p-4 rounded-xl bg-yellow-950/30 border border-yellow-500/20 flex items-center gap-4 text-yellow-200/90 shadow-[0_0_20px_-5px_rgba(234,179,8,0.1)]">
                    <div className="h-10 w-10 shrink-0 rounded-full bg-yellow-900/40 flex items-center justify-center border border-yellow-500/30">
                        <Users className="h-5 w-5 text-yellow-500" />
                    </div>
                    <div>
                        <h4 className="font-bold text-yellow-400 text-sm uppercase tracking-wide">Unregistered Unit Detected</h4>
                        <p className="text-xs md:text-sm mt-0.5 text-zinc-400">
                            You are a member of <span className="font-bold text-white">{factionName}</span>, but this faction is not yet registered in the database.
                            Please contact your faction leader to sign-up on our website.
                        </p>
                    </div>
                </div>
            )
        }
    }

    const totalMembers = factions?.reduce((acc: number, f: any) => acc + (f.member_count || 0), 0) || 0
    const activeFactions = factions?.length || 0

    return (
        <div className="min-h-screen text-foreground bg-background relative overflow-visible">
            {/* Background Patterns */}
            <div className="fixed inset-0 pointer-events-none opacity-[0.02]" style={{ backgroundImage: "url('/grid-pattern.svg')" }}></div>
            <div className="fixed inset-0 pointer-events-none opacity-[0.03]" style={{ backgroundImage: `linear-gradient(#4f46e5 1px, transparent 1px), linear-gradient(to right, #4f46e5 1px, transparent 1px)`, backgroundSize: '60px 60px' }}></div>
            <div className="fixed top-0 left-0 w-full h-[500px] bg-gradient-to-b from-indigo-900/20 via-background/0 to-background pointer-events-none" />

            <div className="container max-w-7xl mx-auto px-4 py-8 relative">
                {/* Hero / Header Section */}
                <div className="mb-12 space-y-8">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                        <div className="space-y-2">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs font-mono uppercase tracking-widest">
                                <Globe className="w-3 h-3" />
                                <span>Global Registry</span>
                            </div>
                            <h1 className="text-5xl md:text-6xl font-black text-white uppercase tracking-tight leading-none">
                                Faction <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-cyan-400">Database</span>
                            </h1>
                            <p className="text-zinc-400 max-w-2xl text-lg">
                                Access the official registry of active organizations. Review unit strength, territory claims, and operational status.
                            </p>
                        </div>

                        {/* Quick Stats */}
                        <div className="flex items-center gap-4">
                            <GamerCard className="px-6 py-4 flex flex-col items-center min-w-[120px]">
                                <span className="text-3xl font-black text-white leading-none">{activeFactions}</span>
                                <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold mt-1">Units Active</span>
                            </GamerCard>
                            <GamerCard className="px-6 py-4 flex flex-col items-center min-w-[120px]">
                                <span className="text-3xl font-black text-white leading-none">{totalMembers}</span>
                                <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold mt-1">Operatives</span>
                            </GamerCard>
                        </div>
                    </div>

                    {/* Faction Alert */}
                    {factionAlert}

                    {/* Search Component */}
                    <div className="w-full">
                        <FactionSearch />
                    </div>
                </div>

                {/* Grid */}
                {(!factions || factions.length === 0) ? (
                    <div className="flex flex-col items-center justify-center py-32 border border-dashed border-white/10 rounded-3xl bg-zinc-900/20">
                        <div className="h-24 w-24 mb-6 rounded-full bg-zinc-900 flex items-center justify-center border border-white/5 shadow-2xl">
                            <Shield className="h-10 w-10 text-zinc-700" />
                        </div>
                        <h3 className="text-xl font-bold text-zinc-400 uppercase tracking-widest">No Signal</h3>
                        <p className="text-zinc-500 mt-2 font-mono text-sm max-w-sm text-center">
                            {query
                                ? `No factions matching identifier "${query}" were found in the database registry.`
                                : "No active faction frequencies detected in this sector."}
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {factions.map((faction: any, idx: number) => (
                            <FactionCard key={faction.id} faction={faction} index={idx} />
                        ))}
                    </div>
                )}
            </div>
        </div>
    )
}
