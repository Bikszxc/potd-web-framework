import { createClient } from "@/utils/supabase/server"
import { Users, Activity, ShieldAlert, Server, Settings, ShoppingBag } from "lucide-react"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import Link from "next/link"

export const dynamic = "force-dynamic"

export default async function AdminDashboardPage() {
    const supabase = await createClient()

    // Fetch Stats
    const { count: userCount } = await supabase
        .from("profiles")
        .select("*", { count: 'exact', head: true })

    const { count: linkedCount } = await supabase
        .from("profiles")
        .select("*", { count: 'exact', head: true })
        .eq("is_linked", true)

    // Using GamerCard aesthetic manually since we are server side here and components might be client
    // But we can create a local server-renderable card structure or just use tailwind

    return (
        <div className="space-y-8">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                <StatCard
                    title="Total Agents"
                    value={userCount || 0}
                    icon={Users}
                    description="Registered personnel"
                />
                <StatCard
                    title="Linked Survivors"
                    value={linkedCount || 0}
                    icon={Activity}
                    description="In-game accounts synced"
                    color="text-green-500"
                />
                <StatCard
                    title="System Status"
                    value="ONLINE"
                    icon={Server}
                    description="All systems nominal"
                    color="text-blue-500"
                />
                <StatCard
                    title="Security Level"
                    value="HIGH"
                    icon={ShieldAlert}
                    description="RLS Policies Active"
                    color="text-red-500"
                />
            </div>

            {/* Removed System/Marketplace Cards - Moved to Nav Bar */}

            {/* Recent Activity / Placeholder */}
            <div className="rounded-xl border border-white/5 bg-card/20 p-6 backdrop-blur-sm">
                <h3 className="text-lg font-semibold mb-4 text-zinc-100">System Logs</h3>
                <div className="space-y-2">
                    <div className="flex items-center justify-between p-3 rounded-lg bg-black/20 border border-white/5">
                        <div className="flex items-center gap-3">
                            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                            <span className="text-sm font-mono text-zinc-400">SYSTEM_INIT</span>
                        </div>
                        <span className="text-xs text-zinc-600">Just now</span>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg bg-black/20 border border-white/5">
                        <div className="flex items-center gap-3">
                            <span className="w-2 h-2 rounded-full bg-blue-500" />
                            <span className="text-sm font-mono text-zinc-400">ADMIN_DASHBOARD_DEPLOYED</span>
                        </div>
                        <span className="text-xs text-zinc-600">2 mins ago</span>
                    </div>
                </div>
            </div>
        </div>
    )
}

function StatCard({ title, value, icon: Icon, description, color }: any) {
    return (
        <div className="rounded-xl border border-white/10 bg-card/30 p-6 backdrop-blur-md hover:bg-card/40 transition-colors shadow-lg shadow-black/20">
            <div className="flex items-center justify-between space-y-0 pb-2">
                <h3 className="tracking-tight text-sm font-medium text-zinc-400 uppercase">{title}</h3>
                <Icon className={`h-4 w-4 ${color || "text-zinc-500"}`} />
            </div>
            <div className="mt-2">
                <div className={`text-2xl font-bold ${color || "text-white"}`}>{value}</div>
                <p className="text-xs text-zinc-500 mt-1">{description}</p>
            </div>
        </div>
    )
}
