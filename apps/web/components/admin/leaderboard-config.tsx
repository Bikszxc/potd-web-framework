"use client"

import { useState } from "react"
import { updateLeaderboardWeights } from "@/app/actions/admin-leaderboard-actions"
import { GamerCard, GamerHeader, GamerButton } from "@/components/ui/gamer-ui"
import { Settings, Save, RefreshCw } from "lucide-react"

export function LeaderboardConfig({ initialWeights }: { initialWeights: any }) {
    const [weights, setWeights] = useState(initialWeights)
    const [isLoading, setIsLoading] = useState(false)
    const [isDirty, setIsDirty] = useState(false)

    const handleChange = (key: string, value: string) => {
        setWeights({ ...weights, [key]: parseFloat(value) || 0 })
        setIsDirty(true)
    }

    const handleSave = async () => {
        setIsLoading(true)
        await updateLeaderboardWeights(weights)
        setIsLoading(false)
        setIsDirty(false)
    }

    const CONFIG_FIELDS = [
        { key: 'zombie_kills', label: 'Zombie Kill', desc: 'Points per zombie kill' },
        { key: 'bandit_kills', label: 'Bandit Kill', desc: 'Points per bandit kill' },
        { key: 'survival_hours', label: 'Survival Hour', desc: 'Points per in-game hour survived' },
        { key: 'economy', label: 'Economy Earned', desc: 'Points per $1 earned' },
    ]

    return (
        <GamerCard className="p-6 h-full">
            <GamerHeader title="Scoring Matrix" icon={<Settings className="h-5 w-5 text-primary" />} subtitle="Point Distribution" />

            <div className="mt-6 space-y-6">
                {CONFIG_FIELDS.map((field) => (
                    <div key={field.key} className="group">
                        <div className="flex items-center justify-between mb-2">
                            <label className="text-sm font-bold text-zinc-300 uppercase tracking-wide group-hover:text-primary transition-colors">
                                {field.label}
                            </label>
                            <span className="text-xs text-zinc-500 font-mono">{field.desc}</span>
                        </div>
                        <input
                            type="number"
                            step="0.1"
                            className="w-full bg-black/40 border border-white/10 rounded-lg p-3 text-white font-mono text-lg focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none transition-all"
                            value={weights[field.key]}
                            onChange={(e) => handleChange(field.key, e.target.value)}
                        />
                    </div>
                ))}
            </div>

            <div className="mt-8 pt-6 border-t border-white/5 flex justify-end">
                <GamerButton
                    variant={isDirty ? "primary" : "secondary"}
                    onClick={handleSave}
                    disabled={isLoading || !isDirty}
                    className="flex items-center gap-2"
                >
                    {isLoading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    Save Configuration
                </GamerButton>
            </div>
        </GamerCard>
    )
}
