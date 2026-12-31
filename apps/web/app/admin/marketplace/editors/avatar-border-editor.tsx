"use client"

import { useState, useEffect } from "react"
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
import { Loader2, Upload, Trash2, Save, Camera, Grid, Sun, Moon, Plus, X } from "lucide-react"
import { createClient } from "@/utils/supabase/client"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { DecorationEffectType } from "@/components/profile/decoration-renderer"
import { upsertMarketplaceItem, MarketplaceItem, MarketplaceTheme } from "@/actions/marketplace-admin"
import { ProfileAvatar } from "@/components/profile/profile-avatar"
import { ManageThemeDialog } from "../themes/manage-theme-dialog"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"

const SHARED_EFFECTS: DecorationEffectType[] = ['static']
const BORDER_ONLY_EFFECTS: DecorationEffectType[] = [
    'pulse', 'breathe', 'glow', 'neon', 'shine', 'glitch', 'chromatic', 'shake', 'spin', 'rainbow'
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

interface AvatarBorderEditorProps {
    itemToEdit?: MarketplaceItem
    onClose: () => void
    themes: MarketplaceTheme[]
}

export function AvatarBorderEditor({ itemToEdit, onClose, themes }: AvatarBorderEditorProps) {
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
    const [assetUrl, setAssetUrl] = useState(itemToEdit?.asset_url || "")

    // Filters (Multi-select)
    const [selectedColors, setSelectedColors] = useState<string[]>(itemToEdit?.colors || [])
    const [selectedThemeIds, setSelectedThemeIds] = useState<string[]>(itemToEdit?.themes?.map(t => t.id) || [])

    // Effects State
    const meta = itemToEdit?.metadata || {}
    const [effectType, setEffectType] = useState<DecorationEffectType>(meta.effect || "static")
    const [intensity, setIntensity] = useState(meta.intensity ?? 1)
    const [tintColor, setTintColor] = useState(meta.color || "#fbbf24")
    const [speed, setSpeed] = useState(meta.speed ?? 1)
    const [scale, setScale] = useState(meta.scale ?? 1)
    const [staticFrameUrl, setStaticFrameUrl] = useState(meta.static_frame_url || "")

    // Preview Controls
    const [bgMode, setBgMode] = useState<"dark" | "light" | "grid">("grid")
    const [viewMode, setViewMode] = useState<"animated" | "static">("animated")
    const [captureLoading, setCaptureLoading] = useState(false)

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files || e.target.files.length === 0) return
        const file = e.target.files[0]
        setUploading(true)

        try {
            const fileExt = file.name.split('.').pop()
            const fileName = `marketplace/${Date.now()}.${fileExt}`
            const { error: uploadError } = await supabase.storage.from('decorations').upload(fileName, file)

            if (uploadError) throw uploadError

            const { data: { publicUrl } } = supabase.storage.from('decorations').getPublicUrl(fileName)
            setAssetUrl(publicUrl)
            toast.success("Border asset uploaded")
        } catch (error: any) {
            toast.error("Upload failed: " + error.message)
        } finally {
            setUploading(false)
        }
    }

    const handleStaticUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.[0]) return
        const file = e.target.files[0]
        setCaptureLoading(true)
        try {
            const fileName = `marketplace/static/${Date.now()}_manual.${file.name.split('.').pop()}`
            const { error } = await supabase.storage.from('decorations').upload(fileName, file)
            if (error) throw error
            const { data: { publicUrl } } = supabase.storage.from('decorations').getPublicUrl(fileName)
            setStaticFrameUrl(publicUrl)
            toast.success("Static frame uploaded")
        } catch (err: any) {
            toast.error(err.message)
        } finally {
            setCaptureLoading(false)
        }
    }

    const handleSave = async () => {
        if (!name || !assetUrl) {
            toast.error("Name and Asset are required")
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
            color: tintColor,
            speed,
            scale,
            static_frame_url: staticFrameUrl,
        }

        const payload: Partial<MarketplaceItem> = {
            id: itemToEdit?.id,
            name,
            description,
            type: "avatar_border",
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
            toast.success(itemToEdit ? "Border updated" : "Border created")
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

    const previewMetadata = { effect: effectType, intensity, color: tintColor, speed, scale, static_frame_url: staticFrameUrl }

    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
            {/* LEFT: Controls (5 cols) */}
            <div className="lg:col-span-5 space-y-6 overflow-y-auto pr-2 max-h-[80vh]">
                <div className="space-y-4 p-4 rounded-xl bg-zinc-900/30 border border-white/5">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                        <span className="w-1 h-4 bg-primary rounded-full" />
                        Basic Info
                    </h3>
                    <div className="grid gap-4">
                        <div className="space-y-2">
                            <Label>Name</Label>
                            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Gold Glitch Frame" />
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

                        <div className="space-y-2">
                            <Label>Description</Label>
                            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Item description..." className="h-20 resize-none" />
                        </div>
                    </div>
                </div>

                <div className="space-y-4 p-4 rounded-xl bg-zinc-900/30 border border-white/5">
                    <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                        <span className="w-1 h-4 bg-emerald-500 rounded-full" />
                        Assets
                    </h3>
                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label>Border Asset (Animated WEBP/GIF or PNG)</Label>
                            <div className="flex gap-2 items-center">
                                <Button
                                    variant="outline"
                                    className="w-full justify-start text-left font-normal text-muted-foreground hover:text-white border-dashed relative truncate"
                                    onClick={() => document.getElementById('border-upload')?.click()}
                                    title={assetUrl || "No file selected"}
                                >
                                    <Upload className="mr-2 h-4 w-4 flex-shrink-0" />
                                    <span className="truncate">
                                        {uploading ? "Uploading..." : assetUrl ? assetUrl.split('/').pop() : "Choose File"}
                                    </span>
                                </Button>
                                <Input
                                    id="border-upload"
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={handleFileUpload}
                                    disabled={uploading}
                                />
                                {uploading && <Loader2 className="animate-spin h-6 w-6 text-muted-foreground flex-shrink-0" />}
                            </div>
                            <p className="text-[10px] text-muted-foreground">Recommended: 512x512px, Square Aspect Ratio.</p>
                        </div>

                        <div className="space-y-2 pt-4 border-t border-white/5">
                            <Label>Static Fallback (Optional)</Label>
                            <div className="flex gap-2">
                                <Button
                                    variant="outline"
                                    className="flex-1 justify-start text-left font-normal text-muted-foreground hover:text-white border-dashed truncate"
                                    onClick={() => document.getElementById('static-upload')?.click()}
                                    title={staticFrameUrl || "No file selected"}
                                >
                                    <Upload className="mr-2 h-4 w-4 flex-shrink-0" />
                                    <span className="truncate">
                                        {captureLoading ? "Processing..." : staticFrameUrl ? staticFrameUrl.split('/').pop() : "Choose File"}
                                    </span>
                                </Button>
                                <Input
                                    id="static-upload"
                                    type="file"
                                    accept="image/*"
                                    className="hidden"
                                    onChange={handleStaticUpload}
                                    disabled={captureLoading}
                                />
                                <Button
                                    size="icon"
                                    variant="outline"
                                    onClick={() => {
                                        const img = document.getElementById('preview-image') as HTMLImageElement
                                        if (!img) {
                                            console.error("Capture Error: #preview-image element not found in DOM.")
                                            return toast.error("Error: Preview image element missing.")
                                        }
                                        if (!img.src) {
                                            return toast.error("Error: No source image loaded.")
                                        }

                                        // Ensure image is loaded before capturing
                                        if (!img.complete || img.naturalWidth === 0) {
                                            return toast.error("Please wait for the animation to fully load.")
                                        }

                                        setCaptureLoading(true)
                                        try {
                                            const canvas = document.createElement('canvas')
                                            canvas.width = img.naturalWidth
                                            canvas.height = img.naturalHeight
                                            const ctx = canvas.getContext('2d')
                                            if (!ctx) throw new Error("Could not get 2d context")

                                            // Capture: Draw the current state of the img element
                                            // Note: For GIFs/WEBPs, this typically draws the first frame.
                                            ctx.drawImage(img, 0, 0)

                                            canvas.toBlob(async (blob) => {
                                                if (!blob) {
                                                    setCaptureLoading(false)
                                                    return toast.error("Canvas capture failed (empty blob).")
                                                }
                                                const file = new File([blob], "static-frame.png", { type: "image/png" })
                                                const fileName = `marketplace/static/${Date.now()}.png`
                                                const { error } = await supabase.storage.from('decorations').upload(fileName, file)
                                                if (error) throw error
                                                const { data: { publicUrl } } = supabase.storage.from('decorations').getPublicUrl(fileName)
                                                setStaticFrameUrl(publicUrl)
                                                toast.success("Static frame captured successfully")
                                                setCaptureLoading(false)
                                            }, 'image/png')
                                        } catch (e: any) {
                                            console.error("Capture Failed:", e)
                                            toast.error("Capture failed: " + e.message)
                                            setCaptureLoading(false)
                                        }
                                    }}
                                    disabled={!assetUrl || captureLoading}
                                    title="Snap first frame (Thumbnail)"
                                >
                                    {captureLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>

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
                                    {[...SHARED_EFFECTS, ...BORDER_ONLY_EFFECTS].map(e => (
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
                                        <div className="w-8 h-8 rounded border border-white/10" style={{ backgroundColor: tintColor }} />
                                        <Input value={tintColor} onChange={(e) => setTintColor(e.target.value)} className="font-mono" />
                                    </div>
                                </div>
                            </>
                        )}

                        <div className="space-y-2 pt-2 border-t border-white/5">
                            <div className="flex justify-between"><Label>Scale Correction</Label><span className="text-xs text-muted-foreground">{scale}x</span></div>
                            <Slider value={[scale]} min={0.5} max={1.5} step={0.01} onValueChange={([v]) => setScale(v)} />
                            <p className="text-[10px] text-muted-foreground">Adjust alignment if border doesn't fit standard avatars.</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* RIGHT: Preview (7 cols) */}
            <div className="lg:col-span-7 flex flex-col h-full bg-zinc-950 rounded-2xl border border-zinc-800 overflow-hidden relative">
                {/* Background Toggle Toolbar */}
                <div className="absolute top-4 right-4 z-20 flex gap-2">
                    {/* View Mode Toggle */}
                    <div className="flex bg-zinc-900/80 backdrop-blur border border-white/10 rounded-full p-1 shadow-xl">
                        <button
                            onClick={() => setViewMode("animated")}
                            className={`px-3 py-1 text-xs font-bold rounded-full transition-all ${viewMode === 'animated' ? 'bg-indigo-500 text-white shadow-lg' : 'text-zinc-500 hover:text-zinc-300'}`}
                        >
                            Animated
                        </button>
                        <button
                            onClick={() => setViewMode("static")}
                            disabled={!staticFrameUrl}
                            className={`px-3 py-1 text-xs font-bold rounded-full transition-all ${viewMode === 'static' ? 'bg-emerald-500 text-white shadow-lg' : 'text-zinc-500 hover:text-zinc-300'} ${!staticFrameUrl && 'opacity-50 cursor-not-allowed'}`}
                            title={!staticFrameUrl ? "Upload a static frame first" : "View Static Fallback"}
                        >
                            Static
                        </button>
                    </div>

                    {/* BG Mode Toggle */}
                    <div className="flex bg-zinc-900/80 backdrop-blur border border-white/10 rounded-full p-1 shadow-xl">
                        <button
                            onClick={() => setBgMode("grid")}
                            className={`p-2 rounded-full transition-all ${bgMode === 'grid' ? 'bg-white/10 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                        >
                            <Grid className="w-4 h-4" />
                        </button>
                        <button
                            onClick={() => setBgMode("dark")}
                            className={`p-2 rounded-full transition-all ${bgMode === 'dark' ? 'bg-white/10 text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
                        >
                            <Moon className="w-4 h-4" />
                        </button>
                        <button
                            onClick={() => setBgMode("light")}
                            className={`p-2 rounded-full transition-all ${bgMode === 'light' ? 'bg-white/10 text-zinc-900' : 'text-zinc-500 hover:text-zinc-300'}`}
                        >
                            <Sun className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                {/* Main Preview Area */}
                <div
                    className={`flex-1 flex flex-col items-center justify-center p-12 relative transition-colors duration-500
                        ${bgMode === 'light' ? 'bg-zinc-100' : bgMode === 'dark' ? 'bg-zinc-950' : 'bg-[#121212]'}
                    `}
                >
                    {/* ... Grid BG ... */}
                    {bgMode === 'grid' && (
                        <div className="absolute inset-0 opacity-[0.03] pointer-events-none"
                            style={{
                                backgroundImage: `linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)`,
                                backgroundSize: '40px 40px'
                            }}
                        />
                    )}

                    <div className="relative group scale-150 transform-gpu">
                        <ProfileAvatar
                            src="https://api.dicebear.com/9.x/notionists/svg?seed=Preview"
                            fallback="PV"
                            className="w-48 h-48 sm:w-64 sm:h-64 shadow-2xl"
                            border={assetUrl ? {
                                asset_url: (viewMode === 'static' && staticFrameUrl) ? staticFrameUrl : assetUrl,
                                metadata: (viewMode === 'static') ? { ...previewMetadata, effect: 'static' } : previewMetadata
                            } : undefined}
                            animateOnHover={false} // Always animate in editor
                        />

                        {/* Hidden Image for Capture Source */}
                        {assetUrl && (
                            <img
                                id="preview-image"
                                src={assetUrl}
                                className="absolute opacity-0 pointer-events-none"
                                crossOrigin="anonymous"
                                alt="Hidden Source"
                            />
                        )}
                    </div>

                    <div className="mt-12 text-center space-y-2 max-w-md">
                        <h2 className={`text-2xl font-black tracking-tight ${bgMode === 'light' ? 'text-zinc-900' : 'text-white'}`}>
                            {name || "Untitled Border"}
                        </h2>
                        <div className="flex items-center justify-center gap-2">
                            <div className={`px-2 py-0.5 rounded text-xs font-mono border ${bgMode === 'light' ? 'border-zinc-300 text-zinc-600 bg-white' : 'border-zinc-700 text-zinc-400 bg-zinc-900'}`}>
                                {price} Pulps
                            </div>
                            {isPremium && (
                                <div className="px-2 py-0.5 rounded text-xs font-mono border border-amber-500/30 text-amber-500 bg-amber-500/10">
                                    PREMIUM
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Footer / Actions */}
                <div className="p-4 border-t border-white/10 bg-zinc-900/50 flex justify-between items-center backdrop-blur-md">
                    <div className="text-xs text-muted-foreground font-mono">
                        {assetUrl ? "Asset Loaded" : "No Asset Selected"}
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
