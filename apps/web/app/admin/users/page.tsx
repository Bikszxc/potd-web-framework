import { createClient } from "@/utils/supabase/server"
import { isAdmin } from "@/lib/access-control"
import { getAdminRoleId } from "@/lib/admin"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"

export default async function AdminUsersPage() {
    const supabase = await createClient()
    const adminRoleId = await getAdminRoleId()

    // Fetch all profiles
    // Limit to 50 for now, add pagination later if needed
    const { data: profiles } = await supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50)

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-white mb-1">Operatives</h2>
                    <p className="text-zinc-400 text-sm">Manage registered personnel ({profiles?.length || 0} displayed)</p>
                </div>
                <div className="flex items-center gap-2">
                    <div className="relative w-64">
                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-zinc-500" />
                        <Input
                            placeholder="Find agent..."
                            className="pl-9 bg-black/20 border-white/10 text-sm"
                        />
                    </div>
                </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-card/20 backdrop-blur-md overflow-hidden">
                <table className="w-full text-left text-sm">
                    <thead className="bg-black/40 border-b border-white/5 font-medium text-zinc-400 uppercase tracking-wider text-xs">
                        <tr>
                            <th className="px-6 py-4">Agent</th>
                            <th className="px-6 py-4">Linked Identity</th>
                            <th className="px-6 py-4">Status</th>
                            <th className="px-6 py-4">Joined</th>
                            <th className="px-6 py-4 text-right">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {profiles?.map((profile) => (
                            <tr key={profile.id} className="hover:bg-white/5 transition-colors">
                                <td className="px-6 py-4">
                                    <div className="flex items-center gap-3">
                                        <Avatar className="h-9 w-9 border border-white/10">
                                            <AvatarImage src={profile.avatar_url} alt={profile.username || "User"} />
                                            <AvatarFallback>{profile.username?.slice(0, 2).toUpperCase() || "??"}</AvatarFallback>
                                        </Avatar>
                                        <div>
                                            <div className="font-medium text-white">{profile.username || "Unknown"}</div>
                                            <div className="text-xs text-zinc-500 font-mono">{profile.id.slice(0, 8)}...</div>
                                        </div>
                                    </div>
                                </td>
                                <td className="px-6 py-4">
                                    {profile.is_linked ? (
                                        <div className="flex flex-col">
                                            <span className="text-green-400 font-medium">{profile.pz_username}</span>
                                            <span className="text-[10px] text-green-500/50 uppercase tracking-wide">Synced</span>
                                        </div>
                                    ) : (
                                        <span className="text-zinc-600 italic">Not linked</span>
                                    )}
                                </td>
                                <td className="px-6 py-4">
                                    <div className="flex gap-2">
                                        {profile.discord_roles?.length ? (
                                            <Badge variant="outline" className="border-indigo-500/30 text-indigo-400 bg-indigo-500/10">
                                                Discord Linked
                                            </Badge>
                                        ) : null}
                                        {isAdmin(profile, adminRoleId) && (
                                            <Badge variant="outline" className="border-red-500/30 text-red-500 bg-red-500/10 hover:bg-red-500/10">
                                                ADMIN
                                            </Badge>
                                        )}
                                    </div>
                                </td>
                                <td className="px-6 py-4 text-zinc-400">
                                    {new Date(profile.created_at).toLocaleDateString()}
                                </td>
                                <td className="px-6 py-4 text-right">
                                    <Button size="sm" variant="ghost" className="h-8 text-zinc-400 hover:text-white">
                                        ...
                                    </Button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    )
}
