"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { Loader2, Upload, Trash2, Save, Image as ImageIcon, CreditCard, LayoutTemplate, Skull, Crosshair, Coins, Clock, Trophy, X, Plus } from "lucide-react"
import { createClient } from "@/utils/supabase/client"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { DecorationEffectType, DecorationRenderer } from "@/components/profile/decoration-renderer"
import { upsertMarketplaceItem, MarketplaceItem, MarketplaceTheme } from "@/actions/marketplace-admin"
import { ProfileAvatar } from "@/components/profile/profile-avatar"
import { UserHoverCard, UserCardPanel } from "@/components/profile/user-hover-card"
import { ManageThemeDialog } from "../themes/manage-theme-dialog"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"

const SHARED_EFFECTS: DecorationEffectType[] = ['static']
const BANNER_ONLY_EFFECTS: DecorationEffectType[] = [
    'scanlines', 'scanner', 'holographic', 'vignette_pulse', 'rgb_shift', 'noise'
]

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

interface ProfileBannerEditorProps {
    itemToEdit?: MarketplaceItem
    onClose: () => void
    themes: MarketplaceTheme[]
}

export function ProfileBannerEditor({ itemToEdit, onClose, themes }: ProfileBannerEditorProps) {
    const [loading, setLoading] = useState(false)
    const [uploading, setUploading] = useState(false)
    const router = useRouter()
    const supabase = createClient()

    // Form State
    const [name, setName] = useState(itemToEdit?.name || "")
    const [description, setDescription] = useState(itemToEdit?.description || "")
    const [price, setPrice] = useState(itemToEdit?.price_pulps || 0)
    const [isPremium, setIsPremium] = useState(itemToEdit?.is_premium || false)
    const [isMarketable, setIsMarketable] = useState(itemToEdit?.is_marketable ?? true)

    // Filters (Multi-select)
    const [selectedColors, setSelectedColors] = useState<string[]>(itemToEdit?.colors || [])
    const [selectedThemeIds, setSelectedThemeIds] = useState<string[]>(itemToEdit?.themes?.map(t => t.id) || [])

    // Banner Assets
    const [assetUrl, setAssetUrl] = useState(itemToEdit?.asset_url || "")
    const meta = itemToEdit?.metadata || {}
    const [hoverAssetUrl, setHoverAssetUrl] = useState(meta.hover_asset_url || "")

    // Effects State
    const [effectType, setEffectType] = useState<DecorationEffectType>(meta.effect || "static")
    const [intensity, setIntensity] = useState(meta.intensity ?? 1)
    const [color, setColor] = useState(meta.color || "#fbbf24")
    const [speed, setSpeed] = useState(meta.speed ?? 1)
    const [scale, setScale] = useState(meta.scale ?? 1) // Main banner scale
    const [hoverScale, setHoverScale] = useState(meta.hover_scale ?? 1) // Hover card scale

    const handleMainUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.[0]) return
        const file = e.target.files[0]
        setUploading(true)

        try {
            const fileName = `marketplace/banners/${Date.now()}_main.${file.name.split('.').pop()}`
            const { error: uploadError } = await supabase.storage.from('decorations').upload(fileName, file)
            if (uploadError) throw uploadError
            const { data: { publicUrl } } = supabase.storage.from('decorations').getPublicUrl(fileName)
            setAssetUrl(publicUrl)
            toast.success("Main banner uploaded")
        } catch (error: any) {
            toast.error("Upload failed: " + error.message)
        } finally {
            setUploading(false)
        }
    }

    const handleHoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.[0]) return
        const file = e.target.files[0]
        setUploading(true)
        try {
            const fileName = `marketplace/banners/${Date.now()}_hover.${file.name.split('.').pop()}`
            const { error } = await supabase.storage.from('decorations').upload(fileName, file)
            if (error) throw error
            const { data: { publicUrl } } = supabase.storage.from('decorations').getPublicUrl(fileName)
            setHoverAssetUrl(publicUrl)
            toast.success("Hover variant uploaded")
        } catch (error: any) {
            toast.error("Upload failed: " + error.message)
        } finally {
            setUploading(false)
        }
    }

    const handleSave = async () => {
        if (!name || !assetUrl) {
            toast.error("Name and Main Asset are required")
            return
        }
        if (selectedColors.length === 0 || selectedThemeIds.length === 0) {
            toast.error("At least one Color and Theme are required")
            return
        }
        setLoading(true)

        const metadata = {
            effect: effectType,
            intensity,
            color,
            speed,
            scale,
            hover_scale: hoverScale,
            hover_asset_url: hoverAssetUrl,
        }

        const payload: Partial<MarketplaceItem> = {
            id: itemToEdit?.id,
            name,
            description,
            type: "profile_banner",
            price_pulps: price,
            is_premium: isPremium,
            is_marketable: isMarketable,
            asset_url: assetUrl,
            colors: selectedColors,
            metadata: metadata,
            is_archived: false
        }

        const result = await upsertMarketplaceItem(payload, selectedThemeIds)
        setLoading(false)

        if (result.error) {
            toast.error(result.error)
        } else {
            toast.success(itemToEdit ? "Banner updated" : "Banner created")
            onClose()
            router.refresh()
        }
    }

    const toggleColor = (colorName: string) => {
        setSelectedColors(prev =>
            prev.includes(colorName)
                ? prev.filter(c => c !== colorName)
                : [...prev, colorName]
        )
    }

    const addTheme = (id: string) => {
        if (!selectedThemeIds.includes(id)) {
            setSelectedThemeIds(prev => [...prev, id])
        }
    }

    const removeTheme = (id: string) => {
        setSelectedThemeIds(prev => prev.filter(t => t !== id))
    }

    const previewMetadata = { effect: effectType, intensity, color, speed, scale }
    const hoverPreviewMetadata = { ...previewMetadata, scale: hoverScale }

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
            {/* LEFT: Controls (5 cols) */}
            <div className="lg:col-span-5 space-y-6 overflow-y-auto pr-2 max-h-[80vh]">
                {/* Basic Info */}
                <div className="space-y-4 p-4 rounded-xl bg-zinc-900/30 border border-white/5">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                        <span className="w-1 h-4 bg-primary rounded-full" />
                        Basic Info
                    </h3>
                    <div className="grid gap-4">
                        <div className="space-y-2">
                            <Label>Name</Label>
                            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Neon City" />
                        </div>

                        {/* Theme & Color */}
                        <div className="space-y-2">
                            <Label>Themes <span className="text-red-500">*</span></Label>
                            <div className="flex flex-col gap-2">
                                <div className="flex gap-2">
                                    <Select onValueChange={addTheme}>
                                        <SelectTrigger className="flex-1">
                                            <SelectValue placeholder="Add Theme" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {themes.filter(t => !selectedThemeIds.includes(t.id)).map(t => (
                                                <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <ManageThemeDialog
                                        onThemeCreated={(id) => addTheme(id)}
                                    />
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {selectedThemeIds.map(tid => {
                                        const theme = themes.find(t => t.id === tid)
                                        return (
                                            <Badge key={tid} variant="secondary" className="gap-1 pl-2 pr-1">
                                                {theme?.name || "Unknown"}
                                                <button onClick={() => removeTheme(tid)} className="hover:bg-zinc-700 rounded-full p-0.5"><X className="w-3 h-3" /></button>
                                            </Badge>
                                        )
                                    })}
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label>Item Colors <span className="text-red-500">*</span></Label>
                            <div className="flex flex-wrap gap-2">
                                {AVAILABLE_COLORS.map(c => (
                                    <button
                                        key={c.name}
                                        onClick={() => toggleColor(c.name)}
                                        className={cn(
                                            "w-6 h-6 rounded-full border border-white/10 transition-all hover:scale-110 relative",
                                            selectedColors.includes(c.name) ? "ring-2 ring-white ring-offset-2 ring-offset-zinc-950" : "opacity-70 hover:opacity-100"
                                        )}
                                        style={{ backgroundColor: c.value }}
                                        title={c.name}
                                    >
                                        {selectedColors.includes(c.name) && (
                                            <span className="absolute inset-0 flex items-center justify-center text-zinc-950 font-bold text-[10px]">✓</span>
                                        )}
                                    </button>
                                ))}
                            </div>
                            <p className="text-[10px] text-muted-foreground">Selected: {selectedColors.join(", ") || "None"}</p>
                        </div>

                        <div className="space-y-2">
                            <Label>Price (Pulps)</Label>
                            <Input type="number" value={price} onChange={(e) => setPrice(Number(e.target.value))} />
                        </div>

                        <div className="flex items-center justify-between">
                            <Label htmlFor="is-marketable">Is Marketable?</Label>
                            <Switch id="is-marketable" checked={isMarketable} onCheckedChange={setIsMarketable} />
                        </div>

                    </div>
                </div>

                {/* Uploads */}
                <div className="space-y-4 p-4 rounded-xl bg-zinc-900/30 border border-white/5">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                        <span className="w-1 h-4 bg-emerald-500 rounded-full" />
                        Banner Assets
                    </h3>

                    {/* Main Banner */}
                    <div className="space-y-2">
                        <Label>Main Leaderboard Banner (15:1)</Label>
                        <div className="flex gap-2">
                            <Button
                                variant="outline"
                                className="w-full justify-start text-left font-normal text-muted-foreground hover:text-white border-dashed truncate relative"
                                onClick={() => document.getElementById('main-banner-upload')?.click()}
                                title={assetUrl || "No file selected"}
                            >
                                <Upload className="mr-2 h-4 w-4 flex-shrink-0" />
                                <span className="truncate">
                                    {uploading ? "Uploading..." : assetUrl ? assetUrl.split('/').pop() : "Choose Main Banner"}
                                </span>
                            </Button>
                            <Input
                                id="main-banner-upload"
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleMainUpload}
                                disabled={uploading}
                            />
                        </div>
                        <p className="text-[10px] text-muted-foreground">Used in the ranking list rows. Recommended: 1500x100px.</p>
                        {assetUrl && (
                            <div className="h-10 w-full rounded overflow-hidden relative border border-white/10 mt-2">
                                <img src={assetUrl} className="w-full h-full object-cover" alt="Main Preview" />
                            </div>
                        )}
                    </div>

                    {/* Hover Variant */}
                    <div className="space-y-2 pt-4 border-t border-white/5">
                        <Label>Hover Card Variant (3:1) - Optional</Label>
                        <div className="flex gap-2">
                            <Button
                                variant="outline"
                                className="w-full justify-start text-left font-normal text-muted-foreground hover:text-white border-dashed truncate relative"
                                onClick={() => document.getElementById('hover-banner-upload')?.click()}
                                title={hoverAssetUrl || "No file selected"}
                            >
                                <Upload className="mr-2 h-4 w-4 flex-shrink-0" />
                                <span className="truncate">
                                    {uploading ? "Uploading..." : hoverAssetUrl ? hoverAssetUrl.split('/').pop() : "Choose Hover Variant"}
                                </span>
                            </Button>
                            <Input
                                id="hover-banner-upload"
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={handleHoverUpload}
                                disabled={uploading}
                            />
                        </div>
                        <p className="text-[10px] text-muted-foreground">Used in the user popup card. If empty, uses main banner. Recommended: 600x200px.</p>
                        {hoverAssetUrl && (
                            <div className="h-16 w-full rounded overflow-hidden relative border border-white/10 mt-2">
                                <img src={hoverAssetUrl} className="w-full h-full object-cover" alt="Hover Preview" />
                                <button className="absolute top-1 right-1 bg-black/50 p-1 rounded hover:bg-red-500" onClick={() => setHoverAssetUrl("")}>
                                    <Trash2 className="w-3 h-3" />
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Effects */}
                <div className="space-y-4 p-4 rounded-xl bg-zinc-900/30 border border-white/5">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                        <span className="w-1 h-4 bg-indigo-500 rounded-full" />
                        Effects
                    </h3>
                    <div className="grid gap-4">
                        <div className="space-y-2">
                            <Label>Effect Type</Label>
                            <Select value={effectType} onValueChange={(v: any) => setEffectType(v)}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {[...SHARED_EFFECTS, ...BANNER_ONLY_EFFECTS].map(e => (
                                        <SelectItem key={e} value={e}>{e.toUpperCase()}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        {effectType !== 'static' && (
                            <>
                                <div className="space-y-2">
                                    <div className="flex justify-between"><Label>Intensity</Label><span className="text-xs text-muted-foreground">{intensity}</span></div>
                                    <Slider value={[intensity]} min={0} max={2} step={0.1} onValueChange={([v]) => setIntensity(v)} />
                                </div>
                                <div className="space-y-2">
                                    <div className="flex justify-between"><Label>Speed</Label><span className="text-xs text-muted-foreground">{speed}x</span></div>
                                    <Slider value={[speed]} min={0.1} max={3} step={0.1} onValueChange={([v]) => setSpeed(v)} />
                                </div>
                                <div className="space-y-2">
                                    <Label>Tint Color</Label>
                                    <div className="flex gap-2">
                                        <div className="w-8 h-8 rounded border border-white/10" style={{ backgroundColor: color }} />
                                        <Input value={color} onChange={(e) => setColor(e.target.value)} className="font-mono" />
                                    </div>
                                </div>
                            </>
                        )}

                        <div className="grid grid-cols-2 gap-4 pt-2 border-t border-white/5">
                            <div className="space-y-2">
                                <div className="flex justify-between"><Label>Main Scale</Label><span className="text-xs text-muted-foreground">{scale}x</span></div>
                                <Slider value={[scale]} min={0.5} max={1.5} step={0.01} onValueChange={([v]) => setScale(v)} />
                            </div>
                            <div className="space-y-2">
                                <div className="flex justify-between"><Label>Hover Scale</Label><span className="text-xs text-muted-foreground">{hoverScale}x</span></div>
                                <Slider value={[hoverScale]} min={0.5} max={1.5} step={0.01} onValueChange={([v]) => setHoverScale(v)} />
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* RIGHT: Previews (7 cols) */}
            <div className="lg:col-span-7 flex flex-col gap-6 h-full overflow-y-auto pb-8">

                {/* 1. Leaderboard Row Preview */}
                <div className="space-y-2">
                    <Label className="flex items-center gap-2">
                        <LayoutTemplate className="w-4 h-4 text-muted-foreground" />
                        Leaderboard Row Preview
                    </Label>
                    <div className="w-full overflow-x-auto p-4 border border-white/5 rounded-xl bg-black/20 relative">
                        {/* Grid Background */}
                        <div className="absolute inset-0 opacity-[0.03] pointer-events-none min-w-[800px]"
                            style={{
                                backgroundImage: `linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)`,
                                backgroundSize: '40px 40px'
                            }}
                        />

                        {/* Single Row - Rank #1 Style */}
                        <div className="relative flex flex-col md:flex-row items-stretch rounded-xl border transition-all duration-300 group overflow-hidden isolation-auto bg-gradient-to-r from-yellow-500/10 to-transparent border-yellow-500/30 shadow-[inset_0_0_20px_rgba(234,179,8,0.05)] min-w-[600px] md:min-w-[900px]">

                            {/* Rank Badge Container */}
                            <div className="flex items-center justify-center p-2 border-r border-white/5 bg-black/20 w-16 md:w-20 shrink-0 relative z-10 h-auto self-stretch rounded-t-xl md:rounded-tr-none md:rounded-l-xl">
                                <div className="w-8 h-8 md:w-10 md:h-10 flex items-center justify-center rounded-lg border backdrop-blur-sm transition-transform group-hover:scale-110 shadow-lg bg-yellow-500/10 border-yellow-500/20">
                                    <Trophy className="w-4 h-4 md:w-5 md:h-5 text-yellow-500 fill-yellow-500/20" />
                                </div>
                            </div>

                            {/* Player Info Container */}
                            <div className="flex items-center gap-3 p-3 relative z-10 flex-1 min-w-0 overflow-hidden">
                                {/* Background Banner for Leaderboard Item */}
                                {assetUrl && (
                                    <div className="absolute inset-0 z-0 opacity-100 pointer-events-none">
                                        <DecorationRenderer
                                            src={assetUrl}
                                            metadata={previewMetadata}
                                            className="w-full h-full object-cover"
                                        />
                                        {/* Gradient Overlay for Readability */}
                                        <div className="absolute inset-0 bg-gradient-to-r from-zinc-950/95 via-zinc-950/80 to-transparent" />
                                    </div>
                                )}

                                <ProfileAvatar
                                    src="https://api.dicebear.com/9.x/notionists/svg?seed=Survivor"
                                    className="h-9 w-9 md:h-10 md:w-10 relative z-10 border border-white/10"
                                    fallback="SV"
                                />

                                <div className="flex flex-col justify-center min-w-0 relative z-10">
                                    <div className="flex items-center gap-1.5 min-w-0 group/name cursor-pointer">
                                        <span className={`font-black text-sm md:text-base tracking-tight transition-colors truncate ${assetUrl ? "text-zinc-100" : "text-white"} drop-shadow-md`}>
                                            Survivor Example
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-1 mt-0.5">
                                        <span className="px-1.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[9px] md:text-[10px] text-zinc-500 font-mono uppercase tracking-wider">
                                            @survivor
                                        </span>
                                        <span className="px-1.5 py-0.5 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-[9px] md:text-[10px] text-yellow-500 font-bold font-mono uppercase tracking-wider">
                                            LON
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Performance Stats & Score Container */}
                            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-4 p-3 border-t md:border-t-0 md:border-l border-white/5 bg-black/20 w-full md:w-auto relative z-10 h-auto self-stretch rounded-b-xl md:rounded-bl-none md:rounded-r-xl">
                                {/* Stat Pills */}
                                <div className="grid grid-cols-2 md:flex gap-1.5 opacity-80">
                                    <div className="flex flex-col items-center justify-center p-1.5 rounded bg-red-950/20 border border-red-500/10 min-w-[50px]">
                                        <Skull className="w-3 h-3 text-zinc-600 mb-1" />
                                        <span className="font-mono text-xs font-bold text-red-200/90 leading-none">1,240</span>
                                    </div>

                                    <div className="flex flex-col items-center justify-center p-1.5 rounded bg-orange-950/20 border border-orange-500/10 min-w-[50px]">
                                        <Crosshair className="w-3 h-3 text-zinc-600 mb-1" />
                                        <span className="font-mono text-xs font-bold text-orange-200/90 leading-none">52</span>
                                    </div>

                                    <div className="flex flex-col items-center justify-center p-1.5 rounded bg-yellow-950/20 border border-yellow-500/10 min-w-[50px]">
                                        <Coins className="w-3 h-3 text-zinc-600 mb-1" />
                                        <span className="font-mono text-xs font-bold text-yellow-200/90 leading-none">$12.5k</span>
                                    </div>

                                    <div className="flex flex-col items-center justify-center p-1.5 rounded bg-emerald-950/20 border border-emerald-500/10 min-w-[50px]">
                                        <Clock className="w-3 h-3 text-zinc-600 mb-1" />
                                        <span className="font-mono text-xs font-bold text-emerald-200/90 leading-none">48h</span>
                                    </div>
                                </div>

                                {/* Score - Big & Bold */}
                                <div className="flex flex-col items-end justify-center pl-0 md:pl-4 md:border-l border-white/5 min-w-[100px]">
                                    <span className="text-[9px] text-zinc-600 uppercase font-black tracking-widest mb-0.5">Score</span>
                                    <span className="font-black text-2xl font-mono tracking-tighter leading-none text-yellow-400 drop-shadow-[0_0_15px_rgba(250,204,21,0.4)]">
                                        12,450
                                    </span>
                                </div>
                            </div>

                            {/* Decorative Glow for Top 3 */}
                            <div className="absolute -right-20 -top-20 w-64 h-64 bg-yellow-500/10 bg-opacity-20 blur-[100px] rounded-full pointer-events-none z-0" />
                        </div>
                    </div>
                </div>

                {/* 2. Hover Card Preview */}
                <div className="space-y-2">
                    <Label className="flex items-center gap-2">
                        <CreditCard className="w-4 h-4 text-muted-foreground" />
                        Hover Card Preview
                    </Label>
                    <div className="w-full flex items-center justify-start py-8 px-4 rounded-xl border border-white/10 bg-[#0a0a0a] relative overflow-hidden overflow-x-auto">
                        <div className="absolute inset-0 opacity-[0.03]"
                            style={{ backgroundImage: `radial-gradient(circle, #fff 1px, transparent 1px)`, backgroundSize: '16px 16px' }}
                        />

                        <div className="mx-auto scale-110 origin-center drop-shadow-2xl">
                            <UserCardPanel
                                author={{
                                    name: "Survivor Example",
                                    username: "survivor",
                                    routingId: "survivor",
                                    faction: "Loner",
                                    avatarUrl: "https://api.dicebear.com/9.x/notionists/svg?seed=Survivor",
                                    fallback: "SE",
                                    banner: (hoverAssetUrl || assetUrl) ? {
                                        asset_url: hoverAssetUrl || assetUrl,
                                        metadata: hoverPreviewMetadata
                                    } : null
                                }}
                                stats={{
                                    characterName: "Survivor Example",
                                    bio: "This is a preview of how your bio will look. Survivors across the wasteland will see this card when they hover over your name.",
                                    kills: { zombies: 1240, bandits: 52, survivors: 12 }
                                }}
                                disableNavigation={true}
                            />
                        </div>
                    </div>
                </div>

                {/* Footer Controls */}
                <div className="flex-1" />
                <div className="p-4 border border-white/10 bg-zinc-900/50 rounded-xl flex justify-between items-center backdrop-blur-md">
                    <div className="text-xs text-muted-foreground font-mono">
                        {assetUrl ? "Main Banner Loaded" : "No Main Banner"}
                    </div>
                    <div className="flex gap-2">
                        <Button variant="ghost" onClick={onClose}>Cancel</Button>
                        <Button onClick={handleSave} disabled={loading || uploading}>
                            {loading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />}
                            Save Changes
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    )
}
