"use client"

import { useState, useCallback, useEffect } from 'react'
import Cropper from 'react-easy-crop'
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Upload, X, Loader2, ZoomIn } from "lucide-react"
import getCroppedImg from '@/utils/image-helpers'
import { createClient } from '@/utils/supabase/client'
import { toast } from 'sonner'
import { useRouter } from 'next/navigation'

interface ImageUploadDialogProps {
    isOpen: boolean
    onClose: () => void
    onUploadSuccess: (url: string) => void
    aspect: number
    bucketName: 'avatars' | 'covers' | 'milestones'
    userId: string
    title: string
}

export function ImageUploadDialog({
    isOpen,
    onClose,
    onUploadSuccess,
    aspect,
    bucketName,
    userId,
    title
}: ImageUploadDialogProps) {
    const [imageSrc, setImageSrc] = useState<string | null>(null)
    const [crop, setCrop] = useState({ x: 0, y: 0 })
    const [zoom, setZoom] = useState(1)
    const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null)
    const [isUploading, setIsUploading] = useState(false)
    const router = useRouter()
    const supabase = createClient()

    const onCropComplete = useCallback((croppedArea: any, croppedAreaPixels: any) => {
        setCroppedAreaPixels(croppedAreaPixels)
    }, [])

    const onFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            const file = e.target.files[0]
            readFile(file)
        }
    }

    const readFile = (file: File) => {
        const reader = new FileReader()
        reader.addEventListener('load', () => setImageSrc(reader.result as string))
        reader.readAsDataURL(file)
    }

    // Handle Paste
    useEffect(() => {
        const handlePaste = (e: ClipboardEvent) => {
            if (!isOpen || imageSrc) return // Only handle if open and no image yet

            const items = e.clipboardData?.items
            if (!items) return

            for (let i = 0; i < items.length; i++) {
                if (items[i].type.indexOf('image') !== -1) {
                    const file = items[i].getAsFile()
                    if (file) {
                        e.preventDefault()
                        readFile(file)
                        return // Only take the first image
                    }
                }
            }
        }

        window.addEventListener('paste', handlePaste)
        return () => window.removeEventListener('paste', handlePaste)
    }, [isOpen, imageSrc])

    const handleUpload = async () => {
        if (!imageSrc || !croppedAreaPixels) return

        setIsUploading(true)
        try {
            const croppedBlob = await getCroppedImg(imageSrc, croppedAreaPixels)
            if (!croppedBlob) throw new Error("Failed to crop image")

            const fileExt = 'webp'
            const fileName = `${userId}/${Date.now()}.${fileExt}`
            const contentType = 'image/webp'

            // Upload to Storage
            const { error: uploadError } = await supabase.storage
                .from(bucketName)
                .upload(fileName, croppedBlob, {
                    contentType,
                    upsert: true
                })

            if (uploadError) throw uploadError

            // Get Public URL
            const { data: { publicUrl } } = supabase.storage
                .from(bucketName)
                .getPublicUrl(fileName)

            // Update Profile Record only if it's an avatar or cover
            if (bucketName === 'avatars' || bucketName === 'covers') {
                const updateData = bucketName === 'avatars'
                    ? { avatar_url: publicUrl }
                    : { cover_url: publicUrl }

                const { error: updateError } = await supabase
                    .from('profiles')
                    .update(updateData)
                    .eq('id', userId)

                if (updateError) throw updateError
            }

            // For milestones (and others), we just return the URL via onUploadSuccess below

            toast.success("Image uploaded successfully!")
            onUploadSuccess(publicUrl)
            onClose()
            setImageSrc(null)
            setZoom(1)
            router.refresh()

        } catch (error: any) {
            console.error(error)
            toast.error(error.message || "Failed to upload image")
        } finally {
            setIsUploading(false)
        }
    }

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-md bg-zinc-950 border-zinc-800 text-white">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                </DialogHeader>

                {!imageSrc ? (
                    <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-zinc-800 rounded-lg bg-zinc-900/50 hover:bg-zinc-900 transition-colors cursor-pointer relative">
                        <input
                            type="file"
                            onChange={onFileChange}
                            accept="image/*"
                            className="absolute inset-0 opacity-0 cursor-pointer"
                        />
                        <Upload className="w-10 h-10 text-zinc-500 mb-4" />
                        <p className="text-sm text-zinc-400 text-center font-medium">
                            Click or drag to upload an image
                        </p>
                        <p className="text-xs text-zinc-600 mt-2 text-center">
                            Supports JPG, PNG, WEBP
                        </p>
                    </div>
                ) : (
                    <div className="space-y-6">
                        <div className="relative h-64 w-full bg-black rounded-lg overflow-hidden border border-zinc-800">
                            <Cropper
                                image={imageSrc}
                                crop={crop}
                                zoom={zoom}
                                aspect={aspect}
                                onCropChange={setCrop}
                                onCropComplete={onCropComplete}
                                onZoomChange={setZoom}
                            />
                        </div>

                        <div className="flex items-center gap-4">
                            <ZoomIn className="h-4 w-4 text-zinc-400" />
                            <Slider
                                value={[zoom]}
                                min={1}
                                max={3}
                                step={0.1}
                                onValueChange={(val: number[]) => setZoom(val[0])}
                                className="flex-1"
                            />
                        </div>

                        <div className="flex justify-end gap-2">
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setImageSrc(null)
                                    setZoom(1)
                                }}
                                disabled={isUploading}
                                className="border-zinc-700 bg-transparent hover:bg-zinc-900 text-zinc-300"
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={handleUpload}
                                disabled={isUploading}
                                className="bg-primary text-primary-foreground hover:bg-primary/90"
                            >
                                {isUploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Save Change
                            </Button>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    )
}
