"use client"

import { useState, useEffect } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
import {
    Accordion,
    AccordionContent,
    AccordionItem,
    AccordionTrigger,
} from "@/components/ui/accordion"
import { MarketplaceTheme } from "@/actions/marketplace-admin"
import { cn } from "@/lib/utils"
import { Filter, RotateCcw } from "lucide-react"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

// Use same colors as admin
const AVAILABLE_COLORS = [
    { name: "Red", value: "#ef4444" },
    { name: "Blue", value: "#3b82f6" },
    { name: "Yellow", value: "#eab308" },
    { name: "Green", value: "#22c55e" },
    { name: "Orange", value: "#f97316" },
    { name: "Purple", value: "#a855f7" },
    { name: "White", value: "#ffffff" },
    { name: "Black", value: "#000000" },
    { name: "Brown", value: "#78350f" },
    { name: "Pink", value: "#ec4899" },
]

interface MarketplaceFiltersProps {
    themes: MarketplaceTheme[]
    counts?: {
        borders: number
        banners: number
        bundles: number
    }
}

export function MarketplaceFilters({ themes }: MarketplaceFiltersProps) {
    const router = useRouter()
    const searchParams = useSearchParams()

    // Parse initial state from URL
    const initialTypes = searchParams.get("types")?.split(",") || []
    const initialColors = searchParams.get("colors")?.split(",") || []
    const initialThemes = searchParams.get("themes")?.split(",") || []

    const [selectedTypes, setSelectedTypes] = useState<string[]>(initialTypes)
    const [selectedColors, setSelectedColors] = useState<string[]>(initialColors)
    const [selectedThemes, setSelectedThemes] = useState<string[]>(initialThemes)

    // Debounce updates to URL
    useEffect(() => {
        const params = new URLSearchParams(searchParams.toString())

        // Helper to update params cleanly
        const updateParam = (key: string, values: string[]) => {
            if (values.length > 0) {
                params.set(key, values.join(","))
            } else {
                params.delete(key)
            }
        }

        updateParam("types", selectedTypes)
        updateParam("colors", selectedColors)
        updateParam("themes", selectedThemes)

        const currentParams = searchParams.toString()
        const newParams = params.toString()

        // Only push if the query string has actually changed
        if (currentParams !== newParams) {
            // Reset page if filters changed
            if (searchParams.get('page')) params.delete('page')

            router.push(`?${params.toString()}`, { scroll: false })
        }
    }, [selectedTypes, selectedColors, selectedThemes, router, searchParams])

    const toggleType = (type: string) => {
        setSelectedTypes(prev => prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type])
    }

    const toggleColor = (color: string) => {
        setSelectedColors(prev => prev.includes(color) ? prev.filter(c => c !== color) : [...prev, color])
    }

    const toggleTheme = (themeId: string) => {
        setSelectedThemes(prev => prev.includes(themeId) ? prev.filter(t => t !== themeId) : [...prev, themeId])
    }

    const clearFilters = () => {
        setSelectedTypes([])
        setSelectedColors([])
        setSelectedThemes([])
    }

    const hasFilters = selectedTypes.length > 0 || selectedColors.length > 0 || selectedThemes.length > 0

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h3 className="font-bold flex items-center gap-2">
                    <Filter className="w-4 h-4" />
                    Filters
                </h3>
                {hasFilters && (
                    <Button variant="ghost" size="sm" onClick={clearFilters} className="h-8 px-2 text-xs text-muted-foreground hover:text-white">
                        <RotateCcw className="w-3 h-3 mr-1" />
                        Reset
                    </Button>
                )}
            </div>

            <Accordion type="multiple" defaultValue={["type", "color", "theme"]} className="w-full">
                {/* 1. TYPE */}
                <AccordionItem value="type" className="border-white/10">
                    <AccordionTrigger className="text-sm font-semibold text-zinc-300 hover:text-white hover:no-underline py-3">
                        Item Type
                    </AccordionTrigger>
                    <AccordionContent>
                        <div className="space-y-2 pt-1">
                            {[
                                { id: "avatar_border", label: "Avatar Borders" },
                                { id: "profile_banner", label: "Profile Banners" },
                                { id: "bundle", label: "Bundles" },
                            ].map((type) => (
                                <div key={type.id} className="flex items-center space-x-2">
                                    <Checkbox
                                        id={type.id}
                                        checked={selectedTypes.includes(type.id)}
                                        onCheckedChange={() => toggleType(type.id)}
                                        className="border-white/20 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                                    />
                                    <Label htmlFor={type.id} className="text-sm text-zinc-400 font-normal cursor-pointer hover:text-white transition-colors">
                                        {type.label}
                                    </Label>
                                </div>
                            ))}
                        </div>
                    </AccordionContent>
                </AccordionItem>

                {/* 2. COLOR */}
                <AccordionItem value="color" className="border-white/10">
                    <AccordionTrigger className="text-sm font-semibold text-zinc-300 hover:text-white hover:no-underline py-3">
                        Colors
                    </AccordionTrigger>
                    <AccordionContent>
                        <TooltipProvider delayDuration={100}>
                            <div className="flex flex-wrap gap-2 pt-1">
                                {AVAILABLE_COLORS.map((color) => {
                                    const isSelected = selectedColors.includes(color.name)
                                    return (
                                        <Tooltip key={color.name}>
                                            <TooltipTrigger asChild>
                                                <button
                                                    onClick={() => toggleColor(color.name)}
                                                    className={cn(
                                                        "w-8 h-8 rounded-full border transition-all relative group",
                                                        isSelected
                                                            ? "border-white ring-2 ring-white/20 scale-110"
                                                            : "border-white/10 hover:border-white/50 hover:scale-105"
                                                    )}
                                                    style={{ backgroundColor: color.value }}
                                                >
                                                    {isSelected && (
                                                        <span className="absolute inset-0 flex items-center justify-center text-zinc-950 font-bold text-xs">
                                                            ✓
                                                        </span>
                                                    )}
                                                </button>
                                            </TooltipTrigger>
                                            <TooltipContent side="bottom" className="bg-zinc-900 border-white/10 text-xs font-bold">
                                                <p>{color.name}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    )
                                })}
                            </div>
                        </TooltipProvider>
                    </AccordionContent>
                </AccordionItem>

                {/* 3. THEME */}
                <AccordionItem value="theme" className="border-white/10">
                    <AccordionTrigger className="text-sm font-semibold text-zinc-300 hover:text-white hover:no-underline py-3">
                        Themes
                    </AccordionTrigger>
                    <AccordionContent>
                        <div className="space-y-2 pt-1 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                            {themes.length === 0 && <p className="text-xs text-muted-foreground">No themes available.</p>}
                            {themes.map((theme) => (
                                <div key={theme.id} className="flex items-center justify-between group">
                                    <div className="flex items-center space-x-2">
                                        <Checkbox
                                            id={theme.id}
                                            checked={selectedThemes.includes(theme.id)}
                                            onCheckedChange={() => toggleTheme(theme.id)}
                                            className="border-white/20 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                                        />
                                        <Label htmlFor={theme.id} className="text-sm text-zinc-400 font-normal cursor-pointer group-hover:text-white transition-colors truncate max-w-[150px]">
                                            {theme.name}
                                        </Label>
                                    </div>
                                    {/* Optional: Show count if we had it */}
                                </div>
                            ))}
                        </div>
                    </AccordionContent>
                </AccordionItem>
            </Accordion>
        </div>
    )
}
