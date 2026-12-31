"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Loader2, Save, Ban, Trash2, Search, UserX } from "lucide-react"
import { updateLeaderboardWeights, getBlacklist, addToBlacklist, removeFromBlacklist, searchPlayers } from "@/app/actions/admin-leaderboard-actions"
import { toast } from "sonner"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Command as CommandPrimitive } from "cmdk"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { format } from "date-fns"

interface ConfigurationViewProps {
    initialWeights: any
}

export function ConfigurationView({ initialWeights }: ConfigurationViewProps) {
    // Scoring State
    const [weights, setWeights] = useState(initialWeights)

    useEffect(() => {
        setWeights(initialWeights)
    }, [initialWeights])
    const [isSaving, setIsSaving] = useState(false)

    // Blacklist State
    const [blacklist, setBlacklist] = useState<any[]>([])
    const [isLoadingBlacklist, setIsLoadingBlacklist] = useState(false)
    const [searchQuery, setSearchQuery] = useState("")
    const [searchResults, setSearchResults] = useState<any[]>([])
    const [selectedPlayer, setSelectedPlayer] = useState<any>(null)
    const [banReason, setBanReason] = useState("")
    const [isSearchOpen, setIsSearchOpen] = useState(false)
    const [isSearching, setIsSearching] = useState(false)

    // Fetch Blacklist on Mount
    useEffect(() => {
        loadBlacklist()
    }, [])

    // Suggestion Debounce
    useEffect(() => {
        const timer = setTimeout(async () => {
            if (searchQuery.length > 0) {
                const results = await searchPlayers(searchQuery)
                setSearchResults(results)
            } else {
                setSearchResults([])
            }
            setIsSearching(false)
        }, 300)
        return () => clearTimeout(timer)
    }, [searchQuery])

    const loadBlacklist = async () => {
        setIsLoadingBlacklist(true)
        const data = await getBlacklist()
        setBlacklist(data)
        setIsLoadingBlacklist(false)
    }

    const handleSaveWeights = async () => {
        setIsSaving(true)
        const result = await updateLeaderboardWeights(weights)
        setIsSaving(false)

        if (result.error) {
            toast.error(result.error)
        } else {
            toast.success("Scoring matrix updated")
        }
    }

    const handleAddBan = async () => {
        if (!selectedPlayer) return toast.error("Select a player first")

        setIsSaving(true)
        const result = await addToBlacklist(selectedPlayer.username, banReason || "Violation of rules")
        setIsSaving(false)

        if (result.error) {
            toast.error(result.error)
        } else {
            toast.success(`Banned ${selectedPlayer.username}`)
            setSelectedPlayer(null)
            setBanReason("")
            loadBlacklist()
        }
    }

    const handleRemoveBan = async (id: string) => {
        if (!confirm("Unban this user?")) return

        const result = await removeFromBlacklist(id)
        if (result.error) {
            toast.error(result.error)
        } else {
            toast.success("User unbanned")
            loadBlacklist()
        }
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-bold text-white">Configuration</h2>
                    <p className="text-sm text-zinc-400">Adjust scoring weights and manage banned players.</p>
                </div>
            </div>

            <Tabs defaultValue="scoring" className="w-full">
                <TabsList className="bg-black/20 border border-white/5 rounded-lg p-1">
                    <TabsTrigger value="scoring">Scoring Matrix</TabsTrigger>
                    <TabsTrigger value="blacklist">Blacklist</TabsTrigger>
                </TabsList>

                <TabsContent value="scoring" className="mt-6">
                    <Card className="bg-black/20 border-white/5">
                        <CardHeader>
                            <CardTitle>Scoring Matrix</CardTitle>
                            <CardDescription>Define points per activity. Higher values encourage specific playstyles.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="space-y-2">
                                    <Label>Zombie Kill (Points)</Label>
                                    <Input
                                        type="number"
                                        className="bg-black/20 border-white/10"
                                        value={weights.zombie_kills}
                                        onChange={(e) => setWeights({ ...weights, zombie_kills: e.target.value === "" ? 0 : parseFloat(e.target.value) })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Bandit Kill (Points)</Label>
                                    <Input
                                        type="number"
                                        className="bg-black/20 border-white/10"
                                        value={weights.bandit_kills}
                                        onChange={(e) => setWeights({ ...weights, bandit_kills: e.target.value === "" ? 0 : parseFloat(e.target.value) })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Survival Hour (Points)</Label>
                                    <Input
                                        type="number"
                                        className="bg-black/20 border-white/10"
                                        value={weights.survival_hours}
                                        onChange={(e) => setWeights({ ...weights, survival_hours: e.target.value === "" ? 0 : parseFloat(e.target.value) })}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Economy Earned (Points per $1)</Label>
                                    <Input
                                        type="number"
                                        step="0.1"
                                        className="bg-black/20 border-white/10"
                                        value={weights.economy}
                                        onChange={(e) => setWeights({ ...weights, economy: e.target.value === "" ? 0 : parseFloat(e.target.value) })}
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end pt-4 border-t border-white/5">
                                <Button onClick={handleSaveWeights} disabled={isSaving}>
                                    {isSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                                    Save Changes
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="blacklist" className="mt-6">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Add Ban Form */}
                        <Card className="bg-black/20 border-white/5 h-fit">
                            <CardHeader>
                                <CardTitle className="text-sm uppercase tracking-wider text-red-500 font-black flex items-center gap-2">
                                    <Ban className="w-4 h-4" /> Ban Player
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="space-y-2">
                                    <Label>Player Search</Label>
                                    <div className="relative">
                                        <Command shouldFilter={false} className="overflow-visible bg-transparent">
                                            <div className="flex items-center border border-white/10 rounded-lg bg-black/20 px-3 focus-within:ring-1 focus-within:ring-white/20 transition-all">
                                                <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
                                                <CommandPrimitive.Input
                                                    placeholder="Search username to ban..."
                                                    value={searchQuery}
                                                    onValueChange={(val) => {
                                                        setSearchQuery(val)
                                                        setIsSearchOpen(true)
                                                        setIsSearching(true)
                                                    }}
                                                    className="flex h-10 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-zinc-500 disabled:cursor-not-allowed disabled:opacity-50 border-none focus:ring-0 shadow-none text-white"
                                                />
                                            </div>

                                            {isSearchOpen && searchQuery.length > 0 && (
                                                <div className="absolute top-[calc(100%+4px)] left-0 w-full bg-zinc-950 border border-white/10 rounded-lg shadow-2xl overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-100">
                                                    <CommandList>
                                                        {isSearching && (
                                                            <div className="p-2 space-y-2">
                                                                <div className="flex items-center gap-2 p-2">
                                                                    <Skeleton className="h-8 w-8 rounded-full bg-white/10" />
                                                                    <div className="space-y-1">
                                                                        <Skeleton className="h-4 w-24 bg-white/10" />
                                                                        <Skeleton className="h-3 w-16 bg-white/10" />
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-2 p-2">
                                                                    <Skeleton className="h-8 w-8 rounded-full bg-white/10" />
                                                                    <div className="space-y-1">
                                                                        <Skeleton className="h-4 w-32 bg-white/10" />
                                                                        <Skeleton className="h-3 w-20 bg-white/10" />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        )}

                                                        {!isSearching && searchResults.length === 0 && searchQuery.length > 0 && (
                                                            <div className="py-6 text-center text-sm text-zinc-500">No players found.</div>
                                                        )}
                                                        {!isSearching && searchResults.length > 0 && (
                                                            <CommandGroup heading="Suggestions">
                                                                {searchResults.map((player) => (
                                                                    <CommandItem
                                                                        key={player.username}
                                                                        className="flex items-center gap-2 cursor-pointer aria-selected:bg-white/10 p-2"
                                                                        onSelect={() => {
                                                                            setSelectedPlayer(player)
                                                                            setSearchQuery("")
                                                                            setIsSearchOpen(false)
                                                                        }}
                                                                    >
                                                                        <Avatar className="h-8 w-8">
                                                                            <AvatarImage src={player.avatar_url} />
                                                                            <AvatarFallback>?</AvatarFallback>
                                                                        </Avatar>
                                                                        <div className="flex flex-col">
                                                                            <span className="text-sm font-bold text-white">{player.username}</span>
                                                                            <span className="text-[10px] text-zinc-500">{player.character_name}</span>
                                                                        </div>
                                                                    </CommandItem>
                                                                ))}
                                                            </CommandGroup>
                                                        )}
                                                    </CommandList>
                                                </div>
                                            )}
                                        </Command>
                                    </div>
                                </div>

                                {selectedPlayer && (
                                    <div className="p-3 bg-white/5 rounded-lg border border-white/10 flex items-center gap-3">
                                        <Avatar className="h-10 w-10">
                                            <AvatarImage src={selectedPlayer.avatar_url} />
                                            <AvatarFallback>?</AvatarFallback>
                                        </Avatar>
                                        <div className="overflow-hidden">
                                            <div className="font-bold text-white truncate">{selectedPlayer.username}</div>
                                            <div className="text-xs text-zinc-500 truncate">{selectedPlayer.character_name}</div>
                                        </div>
                                        <Button variant="ghost" size="icon" className="ml-auto hover:bg-white/10" onClick={() => setSelectedPlayer(null)}>
                                            <UserX className="w-4 h-4 text-zinc-500" />
                                        </Button>
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <Label>Reason</Label>
                                    <Input
                                        placeholder="e.g. Cheating / Exploiting"
                                        className="bg-black/20 border-white/10"
                                        value={banReason}
                                        onChange={(e) => setBanReason(e.target.value)}
                                    />
                                </div>
                                <Button className="w-full bg-red-600 hover:bg-red-700 text-white" onClick={handleAddBan} disabled={isSaving || !selectedPlayer}>
                                    {isSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Ban className="w-4 h-4 mr-2" />}
                                    Ban User
                                </Button>
                            </CardContent>
                        </Card>

                        {/* Ban List */}
                        <div className="lg:col-span-2 space-y-4">
                            <h3 className="font-bold text-zinc-400 text-sm uppercase tracking-wider">Active Blacklist</h3>
                            {isLoadingBlacklist ? (
                                <div className="flex justify-center py-8"><Loader2 className="animate-spin text-zinc-500" /></div>
                            ) : blacklist.length > 0 ? (
                                <div className="space-y-2">
                                    {blacklist.map((entry) => (
                                        <div key={entry.id} className="flex items-center justify-between p-4 bg-black/20 border border-white/5 rounded-xl hover:bg-white/5 transition-colors group">
                                            <div className="flex items-center gap-4">
                                                <div className="h-10 w-10 rounded-full bg-red-500/10 flex items-center justify-center border border-red-500/20 text-red-500">
                                                    <UserX className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <div className="font-bold text-white">@{entry.username}</div>
                                                    <div className="text-xs text-red-400 font-mono">
                                                        "{entry.reason}"
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-4">
                                                <div className="text-right hidden sm:block">
                                                    <div className="text-[10px] text-zinc-600 uppercase font-bold">Banned on</div>
                                                    <div className="text-xs text-zinc-500">{format(new Date(entry.created_at), 'MMM d, yyyy')}</div>
                                                </div>
                                                <Button variant="ghost" size="icon" className="text-zinc-600 hover:text-red-500 hover:bg-red-500/10" onClick={() => handleRemoveBan(entry.id)}>
                                                    <Trash2 className="w-4 h-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="p-8 border-2 border-dashed border-white/5 rounded-xl text-center text-zinc-600">
                                    <p>No banned players.</p>
                                </div>
                            )}
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    )
}
