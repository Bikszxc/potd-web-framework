'use client';
import { currencySymbol, siteConfig } from "@/lib/site-config"
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { DollarSign, User, Save, Loader2, Search, X } from 'lucide-react';
import { GamerButton, GamerCard } from '@/components/ui/gamer-ui';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { createManualDonation } from '@/app/actions/tebex-actions';
import { searchPlayers } from '@/app/actions/admin-leaderboard-actions';
import { Command, CommandEmpty, CommandGroup, CommandItem, CommandList } from "@/components/ui/command";
import { Command as CommandPrimitive } from "cmdk";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";

export function ManualDonationForm() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [username, setUsername] = useState('');
    const [amount, setAmount] = useState('');
    const [note, setNote] = useState('Manual Sync');
    const [date, setDate] = useState('');

    // Search state
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [isSearching, setIsSearching] = useState(false);
    const [selectedPlayer, setSelectedPlayer] = useState<any>(null);

    // Debounced Search
    useEffect(() => {
        const timer = setTimeout(async () => {
            if (searchQuery.length > 0) {
                const results = await searchPlayers(searchQuery);
                setSearchResults(results);
            } else {
                setSearchResults([]);
            }
            setIsSearching(false);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const finalUsername = selectedPlayer ? selectedPlayer.username : username;

        if (!finalUsername || !amount) {
            return toast.error("Username and amount are required");
        }

        const numAmount = parseFloat(amount);
        if (isNaN(numAmount) || numAmount <= 0) {
            return toast.error("Please enter a valid amount");
        }

        setLoading(true);
        try {
            await createManualDonation(finalUsername, numAmount, note, date ? new Date(date).toISOString() : undefined);
            toast.success("Payment synced successfully");

            // Reset form
            setUsername('');
            setAmount('');
            setNote('Manual Sync');
            setDate('');
            setSelectedPlayer(null);
            setSearchQuery('');

            router.refresh();
        } catch (err: any) {
            toast.error(err.message || "Failed to sync payment");
        } finally {
            setLoading(false);
        }
    };

    return (
        <GamerCard allowOverflow className="mb-6 bg-amber-500/5 border-amber-500/20 overflow-visible z-30 relative">
            <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-visible">
                <div className="flex items-center gap-2 mb-2">
                    <div className="p-1.5 rounded bg-amber-500/10 border border-amber-500/20">
                        <DollarSign className="w-4 h-4 text-amber-500" />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-white uppercase tracking-wider">Manual Payment Sync</h3>
                        <p className="text-[10px] text-zinc-500 uppercase font-mono">Add payments made outside Tebex</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 overflow-visible">
                    <div className="space-y-1.5 relative overflow-visible">
                        <Label htmlFor="username" className="text-[10px] uppercase text-zinc-400 font-bold ml-1">Player Search / Manual Input</Label>

                        {!selectedPlayer ? (
                            <div className="relative overflow-visible">
                                <Command shouldFilter={false} className="bg-transparent overflow-visible">
                                    <div className="flex items-center border border-white/10 rounded-lg bg-black/40 px-3 focus-within:ring-1 focus-within:ring-amber-500/50 transition-all">
                                        <Search className="mr-2 h-4 w-4 shrink-0 opacity-50" />
                                        <CommandPrimitive.Input
                                            placeholder="Search username..."
                                            value={searchQuery}
                                            onValueChange={(val) => {
                                                setSearchQuery(val);
                                                setUsername(val); // Keep manual input in sync
                                                setIsSearchOpen(true);
                                                setIsSearching(true);
                                            }}
                                            className="flex h-10 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-zinc-500 disabled:cursor-not-allowed disabled:opacity-50 border-none focus:ring-0 shadow-none text-white"
                                        />
                                    </div>

                                    {isSearchOpen && searchQuery.length > 0 && (
                                        <div className="absolute top-[calc(100%+4px)] left-0 w-full bg-zinc-950 border border-white/10 rounded-lg shadow-2xl overflow-hidden z-[100] animate-in fade-in zoom-in-95 duration-100">
                                            <CommandList>
                                                {isSearching && (
                                                    <div className="p-2 space-y-2">
                                                        <div className="flex items-center gap-2 p-2">
                                                            <Skeleton className="h-8 w-8 rounded-full bg-white/5" />
                                                            <div className="space-y-1">
                                                                <Skeleton className="h-4 w-24 bg-white/5" />
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}

                                                {!isSearching && searchResults.length === 0 && searchQuery.length > 0 && (
                                                    <div className="py-6 text-center text-sm text-zinc-500">
                                                        Press enter for manual: <span className="text-white">"{searchQuery}"</span>
                                                    </div>
                                                )}

                                                {!isSearching && searchResults.length > 0 && (
                                                    <CommandGroup heading="Suggestions">
                                                        {searchResults.map((player) => (
                                                            <CommandItem
                                                                key={player.username}
                                                                className="flex items-center gap-2 cursor-pointer aria-selected:bg-white/10 p-2"
                                                                onSelect={() => {
                                                                    setSelectedPlayer(player);
                                                                    setSearchQuery("");
                                                                    setIsSearchOpen(false);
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
                        ) : (
                            <div className="p-2 px-3 bg-amber-500/10 rounded-lg border border-amber-500/30 flex items-center gap-3 h-10">
                                <Avatar className="h-6 w-6">
                                    <AvatarImage src={selectedPlayer.avatar_url} />
                                    <AvatarFallback>?</AvatarFallback>
                                </Avatar>
                                <div className="overflow-hidden flex-1">
                                    <div className="font-bold text-white text-xs truncate">@{selectedPlayer.username}</div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedPlayer(null);
                                        setUsername('');
                                    }}
                                    className="p-1 hover:bg-white/10 rounded-full transition-colors"
                                >
                                    <X className="w-3 h-3 text-zinc-400" />
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="amount" className="text-[10px] uppercase text-zinc-400 font-bold ml-1">Amount ({siteConfig.currency})</Label>
                        <div className="relative">
                            <span className="absolute left-3 top-2.5 text-emerald-500 font-bold text-sm">{currencySymbol}</span>
                            <Input
                                id="amount"
                                type="number"
                                placeholder="500"
                                value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                                className="pl-8 bg-black/40 border-white/10 h-10 text-sm font-mono text-emerald-400"
                                disabled={loading}
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="date" className="text-[10px] uppercase text-zinc-400 font-bold ml-1">Date (Optional)</Label>
                        <Input
                            id="date"
                            type="date"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            className="bg-black/40 border-white/10 h-10 text-sm"
                            disabled={loading}
                        />
                    </div>


                    <div className="space-y-1.5">
                        <Label htmlFor="note" className="text-[10px] uppercase text-zinc-400 font-bold ml-1">Reference / Note</Label>
                        <Input
                            id="note"
                            placeholder="e.g. Previous GCash Donation"
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                            className="bg-black/40 border-white/10 h-10 text-sm"
                            disabled={loading}
                        />
                    </div>
                </div>

                <div className="flex justify-end pt-2">
                    <GamerButton
                        disabled={loading}
                        variant="primary"
                        className="h-10 px-8 shadow-amber-500/10"
                    >
                        {loading ? (
                            <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                SYNCING...
                            </>
                        ) : (
                            <>
                                <Save className="w-4 h-4 mr-2" />
                                SYNC PAYMENT
                            </>
                        )}
                    </GamerButton>
                </div>
            </form>
        </GamerCard>
    );
}
