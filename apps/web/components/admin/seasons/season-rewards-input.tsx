"use client"

import { useState } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Plus, Trash2, Trophy, Users, Wallet, ArrowRight, X } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

export interface RewardRule {
    rank_start: number
    rank_end: number | null // null means "and below" or just same as start if single
    descriptions: string[]  // Array of strings now
}

export interface SeasonRewards {
    overall: RewardRule[]
    earners: RewardRule[]
    factions: RewardRule[]
}

interface SeasonRewardsInputProps {
    value: SeasonRewards
    onChange: (rewards: SeasonRewards) => void
}

export function SeasonRewardsInput({ value, onChange }: SeasonRewardsInputProps) {
    // Ensure default structure
    const rewards = {
        overall: value?.overall || [],
        earners: value?.earners || [],
        factions: value?.factions || []
    }

    const updateCategory = (category: keyof SeasonRewards, newRules: RewardRule[]) => {
        onChange({ ...rewards, [category]: newRules })
    }

    const addRule = (category: keyof SeasonRewards) => {
        // Default to Single Rank #1 with 1 empty description line
        // rank_end: null for Single Mode by default
        const newRule: RewardRule = { rank_start: 1, rank_end: null, descriptions: [""] }
        updateCategory(category, [...rewards[category], newRule])
    }

    const removeRule = (category: keyof SeasonRewards, index: number) => {
        const rules = [...rewards[category]]
        rules.splice(index, 1)
        updateCategory(category, rules)
    }

    const updateRule = (category: keyof SeasonRewards, index: number, field: keyof RewardRule, val: any) => {
        const rules = [...rewards[category]]
        rules[index] = { ...rules[index], [field]: val }
        updateCategory(category, rules)
    }

    // Description Array Helpers
    const addDescription = (category: keyof SeasonRewards, ruleIndex: number) => {
        const rules = [...rewards[category]]
        const rule = rules[ruleIndex]
        rules[ruleIndex] = { ...rule, descriptions: [...(rule.descriptions || []), ""] }
        updateCategory(category, rules)
    }

    const updateDescription = (category: keyof SeasonRewards, ruleIndex: number, descIndex: number, val: string) => {
        const rules = [...rewards[category]]
        const rule = rules[ruleIndex]
        const newDescs = [...(rule.descriptions || [])]
        newDescs[descIndex] = val
        rules[ruleIndex] = { ...rule, descriptions: newDescs }
        updateCategory(category, rules)
    }

    const removeDescription = (category: keyof SeasonRewards, ruleIndex: number, descIndex: number) => {
        const rules = [...rewards[category]]
        const rule = rules[ruleIndex]
        const newDescs = [...(rule.descriptions || [])]
        newDescs.splice(descIndex, 1)
        rules[ruleIndex] = { ...rule, descriptions: newDescs }
        updateCategory(category, rules)
    }

    const toggleRangeMode = (category: keyof SeasonRewards, ruleIndex: number, wantRange: boolean) => {
        const rules = [...rewards[category]]
        const rule = rules[ruleIndex]

        if (wantRange) {
            // Switch to Range: 
            // If rank_end is null, initialize it to rank_start
            if (rule.rank_end === null) {
                updateRule(category, ruleIndex, 'rank_end', rule.rank_start)
            }
        } else {
            // Switch to Single: Force end = null
            updateRule(category, ruleIndex, 'rank_end', null)
        }
    }

    return (
        <div className="space-y-4">
            <Label>Season Rewards</Label>
            <Tabs defaultValue="overall" className="w-full">
                <TabsList className="w-full bg-black/20 border border-white/5">
                    <TabsTrigger value="overall" className="flex-1">
                        <Trophy className="w-3 h-3 mr-2" /> Overall
                    </TabsTrigger>
                    <TabsTrigger value="earners" className="flex-1">
                        <Wallet className="w-3 h-3 mr-2" /> Earners
                    </TabsTrigger>
                    <TabsTrigger value="factions" className="flex-1">
                        <Users className="w-3 h-3 mr-2" /> Factions
                    </TabsTrigger>
                </TabsList>

                {/* Content for each tab */}
                {(['overall', 'earners', 'factions'] as const).map(category => (
                    <TabsContent key={category} value={category} className="space-y-3 mt-4">
                        {rewards[category].length === 0 ? (
                            <div className="text-center py-8 border border-dashed border-white/10 rounded-lg text-zinc-500 text-xs flex flex-col items-center gap-2">
                                <span>No rewards configured for {category}.</span>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => addRule(category)}
                                    className="h-7 text-xs border-white/10"
                                >
                                    <Plus className="w-3 h-3 mr-1" /> Add First Reward
                                </Button>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {rewards[category].map((rule, idx) => {
                                    // isRange is true if rank_end is NOT null
                                    const isRange = rule.rank_end !== null

                                    return (
                                        <div key={idx} className="bg-white/5 p-3 rounded-lg border border-white/5 relative group">
                                            {/* Header Rule Controls */}
                                            <div className="flex items-center justify-between mb-3">
                                                <div className="flex items-center gap-3">
                                                    {/* Toggle Single/Range */}
                                                    <div className="flex items-center bg-black/20 rounded p-1 border border-white/5">
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => toggleRangeMode(category, idx, false)}
                                                            className={`h-6 text-[10px] px-2 ${!isRange ? 'bg-white/10 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                                                        >
                                                            Single
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => toggleRangeMode(category, idx, true)}
                                                            className={`h-6 text-[10px] px-2 ${isRange ? 'bg-white/10 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                                                        >
                                                            Range
                                                        </Button>
                                                    </div>

                                                    {/* Inputs */}
                                                    <div className="flex items-center gap-2">
                                                        <div className="flex items-center gap-1">
                                                            <span className="text-[10px] text-zinc-500 uppercase font-bold">Rank</span>
                                                            <Input
                                                                type="number"
                                                                className="h-7 w-16 text-xs bg-black/40 border-white/10 px-2 text-center"
                                                                value={rule.rank_start}
                                                                onChange={e => {
                                                                    const val = parseInt(e.target.value) || 1
                                                                    // Only update start. If end is null, it stays null (Single). 
                                                                    // If end is set, it stays separate (Range).
                                                                    updateRule(category, idx, 'rank_start', val)
                                                                }}
                                                            />
                                                        </div>

                                                        {isRange && (
                                                            <>
                                                                <ArrowRight className="w-3 h-3 text-zinc-600" />
                                                                <Input
                                                                    type="number"
                                                                    className="h-7 w-16 text-xs bg-black/40 border-white/10 px-2 text-center"
                                                                    value={rule.rank_end || rule.rank_start}
                                                                    onChange={e => updateRule(category, idx, 'rank_end', parseInt(e.target.value) || rule.rank_start)}
                                                                />
                                                            </>
                                                        )}
                                                    </div>
                                                </div>

                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => removeRule(category, idx)}
                                                    className="h-6 w-6 text-zinc-600 hover:text-red-500 hover:bg-red-500/10"
                                                >
                                                    <Trash2 className="w-3 h-3" />
                                                </Button>
                                            </div>

                                            {/* Rewards List */}
                                            <div className="space-y-2 pl-2 border-l-2 border-white/5 ml-1">
                                                <Label className="text-[10px] text-zinc-500 uppercase tracking-wider block mb-1">Rewards</Label>

                                                {(!rule.descriptions || rule.descriptions.length === 0) && (
                                                    <div className="text-[10px] text-zinc-600 italic mb-2">No rewards added yet.</div>
                                                )}

                                                {(rule.descriptions || []).map((desc, dIdx) => (
                                                    <div key={dIdx} className="flex gap-2">
                                                        <Input
                                                            className="h-8 text-xs bg-black/20 border-white/10"
                                                            placeholder="e.g. $50,000 In-Game Currency"
                                                            value={desc}
                                                            onChange={e => updateDescription(category, idx, dIdx, e.target.value)}
                                                        />
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => removeDescription(category, idx, dIdx)}
                                                            className="h-8 w-8 shrink-0 text-zinc-600 hover:text-red-400"
                                                        >
                                                            <X className="w-3 h-3" />
                                                        </Button>
                                                    </div>
                                                ))}

                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => addDescription(category, idx)}
                                                    className="h-6 text-[10px] text-zinc-500 hover:text-white px-2 mt-1"
                                                >
                                                    <Plus className="w-3 h-3 mr-1" /> Add Reward Line
                                                </Button>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}

                        {rewards[category].length > 0 && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => addRule(category)}
                                className="w-full border-dashed border-white/10 hover:bg-white/5 text-zinc-400 mt-4"
                            >
                                <Plus className="w-3 h-3 mr-2" /> Add Another Rank Rule
                            </Button>
                        )}
                    </TabsContent>
                ))}
            </Tabs>
        </div>
    )
}
