"use client"

import { useState, useRef, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Send, Image as ImageIcon, Loader2, Radio, X, AlertCircle, ChevronDown, Check } from "lucide-react"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { createPost } from "@/app/actions/post-actions"
import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"
import { createClient } from "@/utils/supabase/client"
import { ProfileAvatar } from "@/components/profile/profile-avatar"

interface CreatePostCardProps {
    author: {
        id: string
        name: string
        avatarUrl?: string
        fallback: string
        equippedBorder?: {
            asset_url: string
            metadata: any
        } | null
    }
    contextFactionId?: string // If present, posts created here (as user) will be linked to this faction
}

interface UploadState {
    id: string
    file: File
    previewUrl: string
    progress: number
    status: 'uploading' | 'completed' | 'error'
    remotePath?: string
    publicUrl?: string
}

export function CreatePostCard({ author, contextFactionId }: CreatePostCardProps) {
    const [content, setContent] = useState("")
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [isFocused, setIsFocused] = useState(false)
    const [uploads, setUploads] = useState<UploadState[]>([])
    const fileInputRef = useRef<HTMLInputElement>(null)
    const router = useRouter()
    const supabase = createClient()

    // --- Cleanup on Unmount ---
    // If we want to be strict, we could track uploaded-but-not-posted images and delete them on unmount.
    // However, reliability on unmount is tricky.
    // We will rely on explicit Cancel button for now.

    const processFiles = (files: File[]) => {
        // 1. Create Initial State
        const newUploads = files.map(file => ({
            id: Math.random().toString(36).substring(7),
            file,
            previewUrl: URL.createObjectURL(file),
            progress: 0,
            status: 'uploading' as const
        }))

        setUploads(prev => [...prev, ...newUploads])

        // 2. Start Uploads
        newUploads.forEach(upload => startUpload(upload))
    }

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            processFiles(Array.from(e.target.files))
        }
        // Reset input so same file selection triggers change again if needed
        if (fileInputRef.current) fileInputRef.current.value = ''
    }

    const handlePaste = (e: React.ClipboardEvent) => {
        const items = e.clipboardData.items
        const files: File[] = []
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf('image') !== -1) {
                const file = items[i].getAsFile()
                if (file) files.push(file)
            }
        }
        if (files.length > 0) {
            e.preventDefault()
            processFiles(files)
            setIsFocused(true)
        }
    }

    const startUpload = async (upload: UploadState) => {
        try {
            const fileExt = upload.file.name.split('.').pop()
            const fileName = `${Math.random().toString(36).substring(2, 15)}_${Date.now()}.${fileExt}`
            const filePath = `${author.id}/${fileName}`

            // Get Session for Token
            const { data: { session } } = await supabase.auth.getSession()
            if (!session) throw new Error("No session")

            // Use XHR for Progress
            const xhr = new XMLHttpRequest()
            const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/post_images/${filePath}`

            xhr.open('POST', url)
            xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`)
            // xhr.setRequestHeader('Content-Type', upload.file.type) // Supabase storage usually handles generic binary or sniffed type? Let's check docs. usually okay not to set, or set specific.

            xhr.upload.onprogress = (event) => {
                if (event.lengthComputable) {
                    const percentComplete = (event.loaded / event.total) * 100
                    setUploads(prev => prev.map(u =>
                        u.id === upload.id ? { ...u, progress: percentComplete } : u
                    ))
                }
            }

            xhr.onload = async () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    // Upload Success
                    const { data: { publicUrl } } = supabase.storage
                        .from('post_images')
                        .getPublicUrl(filePath)

                    setUploads(prev => prev.map(u =>
                        u.id === upload.id ? {
                            ...u,
                            status: 'completed',
                            progress: 100,
                            remotePath: filePath,
                            publicUrl: publicUrl
                        } : u
                    ))
                } else {
                    console.error("Upload failed", xhr.responseText)
                    setUploads(prev => prev.map(u =>
                        u.id === upload.id ? { ...u, status: 'error', progress: 0 } : u
                    ))
                    toast.error("Image upload failed")
                }
            }

            xhr.onerror = () => {
                setUploads(prev => prev.map(u =>
                    u.id === upload.id ? { ...u, status: 'error', progress: 0 } : u
                ))
                toast.error("Network error during upload")
            }

            const formData = new FormData() // Wait, storage API expects raw body usually if just uploading file?
            // Actually supabase storage API expects the FILE as the body.
            xhr.send(upload.file)

        } catch (error) {
            console.error("Start upload error:", error)
            setUploads(prev => prev.map(u =>
                u.id === upload.id ? { ...u, status: 'error' } : u
            ))
        }
    }

    const removeUpload = async (index: number) => {
        const upload = uploads[index]

        // Remove from UI immediately
        setUploads(prev => {
            const newUploads = [...prev]
            newUploads.splice(index, 1) // Remove item
            return newUploads
        })
        URL.revokeObjectURL(upload.previewUrl)

        // Delete from Storage if it was uploaded
        if (upload.status === 'completed' && upload.remotePath) {
            const { error } = await supabase.storage
                .from('post_images')
                .remove([upload.remotePath])
            if (error) console.error("Failed to delete removed image:", error)
        }
    }

    const handleCancel = async () => {
        // Delete ALL uploaded images for this cancelled session
        const filesToDelete = uploads
            .filter(u => u.status === 'completed' && u.remotePath)
            .map(u => u.remotePath!)

        if (filesToDelete.length > 0) {
            supabase.storage.from('post_images').remove(filesToDelete) // Fire and forget
        }

        setContent("")
        setUploads([])
        uploads.forEach(u => URL.revokeObjectURL(u.previewUrl))
        setIsFocused(false)
    }

    // Identity State
    const [postingIdentity, setPostingIdentity] = useState<'user' | 'faction'>('user')
    const [userFactionRole, setUserFactionRole] = useState<any>(null)

    useEffect(() => {
        // Fetch User Faction Role
        const fetchRole = async () => {
            const { data } = await supabase.rpc('get_user_faction_role', { user_id_param: author.id })
            if (data && data.length > 0) {
                // Prioritize owner/moderator role
                const officerRole = data.find((r: any) => r.role === 'owner' || r.role === 'moderator')
                if (officerRole) {
                    setUserFactionRole(officerRole)
                }
            }
        }
        fetchRole()
    }, [author.id])

    const handleSubmit = async () => {
        if (!content.trim() && uploads.length === 0) return

        // Block submit if any uploads are in progress
        if (uploads.some(u => u.status === 'uploading')) {
            toast.error("Please wait for uploads to complete")
            return
        }

        if (uploads.some(u => u.status === 'error')) {
            toast.error("Please remove failed uploads")
            return
        }

        setIsSubmitting(true)
        const formData = new FormData()
        formData.append("content", content)
        formData.append("authorId", author.id)

        // Faction Identity Logic
        if (postingIdentity === 'faction' && userFactionRole) {
            formData.append("factionId", userFactionRole.faction_id)
            formData.append("isOfficial", "true")
        } else if (contextFactionId) {
            // Internal Post (Member posting in Faction Page)
            formData.append("factionId", contextFactionId)
            formData.append("isOfficial", "false")
        }

        // Pass successful URLs
        uploads.forEach(u => {
            if (u.publicUrl) {
                formData.append("imageUrls", u.publicUrl)
            }
        })

        const result = await createPost(formData)

        if (result.error) {
            toast.error(result.error)
        } else {
            toast.success("Broadcast sent")
            setContent("")
            // Cleanup previews but DO NOT delete files (they are now linked in DB)
            uploads.forEach(u => URL.revokeObjectURL(u.previewUrl))
            setUploads([])
            setIsFocused(false)
            setPostingIdentity('user') // Reset identity
            router.refresh()
        }
        setIsSubmitting(false)
    }

    return (
        <div className={cn(
            "mb-6 relative border border-white/5 bg-[#09090b]/40 backdrop-blur-md rounded-lg overflow-hidden transition-all duration-300",
            isFocused ? "bg-[#09090b]/60 border-indigo-500/30 shadow-[0_0_20px_-10px_rgba(99,102,241,0.3)] ring-1 ring-indigo-500/20" : "hover:border-white/10 hover:bg-[#09090b]/50"
        )}>
            {/* Top Bar for status/decoration */}
            <div className="flex items-center justify-between px-4 py-2 bg-indigo-950/20 border-b border-indigo-500/10">
                <div className="flex items-center gap-2 text-[10px] text-zinc-500 font-mono tracking-widest uppercase">
                    <Radio className={cn("h-3 w-3", isFocused ? "text-primary animate-pulse" : "text-zinc-600")} />
                    <span>Broadcast Terminal</span>
                </div>
                {isFocused && (
                    <span className="text-[10px] text-primary/70 font-mono animate-pulse">● LIVE SIGNAL</span>
                )}
            </div>

            <div className="p-4 flex gap-4">
                <div className="flex flex-col gap-2 items-center">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild disabled={!userFactionRole}>
                            <div className={cn(
                                "relative group cursor-pointer",
                                !userFactionRole && "cursor-default opacity-100" // Normal opacity if no role
                            )}>
                                <ProfileAvatar
                                    src={postingIdentity === 'faction' ? userFactionRole?.image_url : author.avatarUrl}
                                    fallback={postingIdentity === 'faction' ? userFactionRole?.faction_tag?.[0] : author.fallback}
                                    border={postingIdentity === 'user' ? author.equippedBorder : null}
                                    className={cn(
                                        "h-10 w-10 shrink-0 transition-all",
                                        postingIdentity === 'faction' && "ring-2 ring-amber-500/50 rounded-full"
                                    )}
                                    animateOnHover={true}
                                    externalHover={isFocused}
                                />

                                {/* Dropdown Indicator (Only if has role) */}
                                {userFactionRole && (
                                    <div className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full bg-zinc-900 border border-white/10 flex items-center justify-center text-zinc-400 group-hover:text-white group-hover:bg-zinc-800 transition-colors shadow-sm">
                                        <ChevronDown className="h-3 w-3" />
                                    </div>
                                )}
                            </div>
                        </DropdownMenuTrigger>
                        {userFactionRole && (
                            <DropdownMenuContent align="start" className="w-56 bg-[#050510]/40 backdrop-blur-xl border-white/10 text-zinc-200 shadow-2xl">
                                <DropdownMenuLabel className="text-xs text-zinc-500 uppercase tracking-wider font-bold">Post As</DropdownMenuLabel>
                                <DropdownMenuSeparator className="bg-white/10" />

                                {/* User Option */}
                                <DropdownMenuItem
                                    className="cursor-pointer focus:bg-white/5 focus:text-white gap-3 py-2"
                                    onClick={() => setPostingIdentity('user')}
                                >
                                    <Avatar className="h-6 w-6 border border-white/10">
                                        <AvatarImage src={author.avatarUrl} />
                                        <AvatarFallback className="text-[10px] bg-zinc-800 text-zinc-400">
                                            {author.fallback}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div className="flex flex-col">
                                        <span className="text-sm font-medium leading-none">Myself</span>
                                        <span className="text-[10px] text-zinc-500">Personal Post</span>
                                    </div>
                                    {postingIdentity === 'user' && <Check className="ml-auto h-4 w-4 text-primary" />}
                                </DropdownMenuItem>

                                {/* Faction Option */}
                                <DropdownMenuItem
                                    className="cursor-pointer focus:bg-amber-500/10 focus:text-amber-400 gap-3 py-2"
                                    onClick={() => setPostingIdentity('faction')}
                                >
                                    <Avatar className="h-6 w-6 border border-amber-500/20">
                                        <AvatarImage src={userFactionRole.image_url} />
                                        <AvatarFallback className="text-[10px] bg-amber-900/40 text-amber-500">
                                            {userFactionRole.faction_tag?.[0]}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div className="flex flex-col">
                                        <span className="text-sm font-medium leading-none text-amber-500">{userFactionRole.faction_tag}</span>
                                        <span className="text-[10px] text-zinc-500">Official Broadcast</span>
                                    </div>
                                    {postingIdentity === 'faction' && <Check className="ml-auto h-4 w-4 text-amber-500" />}
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        )}
                    </DropdownMenu>
                </div>

                <div className="flex-1 min-w-0">
                    <div className="relative">
                        <Textarea
                            placeholder="Transmit a new status update..."
                            className={cn(
                                "min-h-[40px] bg-transparent border-none focus-visible:ring-0 p-2 text-sm font-sans text-zinc-200 placeholder:text-zinc-600 resize-none leading-relaxed transition-all",
                                isFocused ? "min-h-[100px]" : "min-h-[40px] overflow-hidden"
                            )}
                            value={content}
                            onChange={(e) => setContent(e.target.value)}
                            onFocus={() => setIsFocused(true)}
                            onPaste={handlePaste}
                            disabled={isSubmitting}
                        />

                        {/* Image Previews & Progress */}
                        {uploads.length > 0 && (
                            <div className="flex gap-2 p-2 mt-2 overflow-x-auto pb-4 custom-scrollbar">
                                {uploads.map((upload, index) => (
                                    <div key={upload.id} className="relative shrink-0 w-24 h-24 rounded-lg overflow-hidden border border-white/10 group bg-black/50">
                                        <img
                                            src={upload.previewUrl}
                                            alt="preview"
                                            className={cn("w-full h-full object-cover transition-opacity", upload.status === 'uploading' && "opacity-50")}
                                        />

                                        {/* Status Indicators */}
                                        {upload.status === 'uploading' && (
                                            <div className="absolute inset-0 flex items-center justify-center">
                                                <div className="w-16 h-16 rounded-full flex items-center justify-center">
                                                    <div className="text-[10px] font-bold text-white z-10">{Math.round(upload.progress)}%</div>
                                                    <svg className="absolute w-full h-full -rotate-90">
                                                        <circle cx="32" cy="32" r="14" stroke="currentColor" strokeWidth="3" fill="none" className="text-white/20" />
                                                        <circle
                                                            cx="32" cy="32" r="14"
                                                            stroke="currentColor" strokeWidth="3" fill="none"
                                                            className="text-primary transition-all duration-200"
                                                            strokeDasharray={88}
                                                            strokeDashoffset={88 - (88 * upload.progress) / 100}
                                                            strokeLinecap="round"
                                                        />
                                                    </svg>
                                                </div>
                                            </div>
                                        )}

                                        {upload.status === 'error' && (
                                            <div className="absolute inset-0 flex items-center justify-center bg-black/60">
                                                <AlertCircle className="h-6 w-6 text-red-500" />
                                            </div>
                                        )}

                                        <button
                                            onClick={() => removeUpload(index)}
                                            className="absolute top-1 right-1 p-1 bg-black/60 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-black/80 z-20"
                                        >
                                            <X className="h-3 w-3" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Action Bar - Only visible when focused or has content */}
                    <AnimatePresence initial={false}>
                        {(isFocused || content || uploads.length > 0) && (
                            <motion.div
                                key="action-bar"
                                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                                animate={{ opacity: 1, height: "auto", marginTop: 12 }}
                                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                                transition={{ duration: 0.25, ease: "easeInOut" }}
                                className="overflow-hidden"
                            >
                                <div className="flex items-center justify-between border-t border-white/5 pt-3">
                                    <div className="flex items-center gap-1">
                                        <input
                                            type="file"
                                            multiple
                                            accept="image/*"
                                            className="hidden"
                                            ref={fileInputRef}
                                            onChange={handleFileSelect}
                                        />
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => fileInputRef.current?.click()}
                                            disabled={isSubmitting}
                                            className="h-8 px-2 text-zinc-500 hover:text-cyan-400 hover:bg-cyan-950/30 transition-colors"
                                        >
                                            <ImageIcon className="h-4 w-4 mr-2" />
                                            <span className="text-xs">Add Images</span>
                                        </Button>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={handleCancel}
                                            disabled={isSubmitting}
                                            className="h-8 text-zinc-500 hover:text-zinc-300 transition-colors hover:bg-white/5"
                                        >
                                            Cancel
                                        </Button>
                                        <Button
                                            size="sm"
                                            onClick={handleSubmit}
                                            disabled={(!content.trim() && uploads.length === 0) || isSubmitting || uploads.some(u => u.status === 'uploading')}
                                            className="h-8 bg-primary/20 hover:bg-primary/30 text-primary border border-primary/20 hover:border-primary/50"
                                        >
                                            {isSubmitting ? (
                                                <Loader2 className="h-4 w-4 animate-spin" />
                                            ) : (
                                                <>
                                                    <Send className="h-3.5 w-3.5 mr-2" />
                                                    Transmit
                                                </>
                                            )}
                                        </Button>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>
        </div>
    )
}
