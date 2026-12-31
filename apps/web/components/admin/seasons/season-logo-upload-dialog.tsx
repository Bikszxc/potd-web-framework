"use client"

import { useState, useCallback, useEffect } from 'react'
import Cropper from 'react-easy-crop'
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { Upload, Loader2, ZoomIn } from "lucide-react"
import getCroppedImg from '@/utils/image-helpers'
import { createClient } from '@/utils/supabase/client'
import { toast } from 'sonner'

interface SeasonLogoUploadDialogProps {
    isOpen: boolean
    onClose: () => void
    onUploadSuccess: (url: string) => void
}

export function SeasonLogoUploadDialog({
    isOpen,
    onClose,
    onUploadSuccess
}: SeasonLogoUploadDialogProps) {
    const [imageSrc, setImageSrc] = useState<string | null>(null)
    const [crop, setCrop] = useState({ x: 0, y: 0 })
    const [zoom, setZoom] = useState(1)
    const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null)
    const [isUploading, setIsUploading] = useState(false)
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
            const fileName = `logos/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`
            const contentType = 'image/webp'

            // Upload to Storage
            const { error: uploadError } = await supabase.storage
                .from('season_logos')
                .upload(fileName, croppedBlob, {
                    contentType,
                    upsert: true
                })

            if (uploadError) throw uploadError

            // Get Public URL
            const { data: { publicUrl } } = supabase.storage
                .from('season_logos')
                .getPublicUrl(fileName)

            toast.success("Logo uploaded successfully!")
            onUploadSuccess(publicUrl)
            handleClose()

        } catch (error: any) {
            console.error(error)
            toast.error(error.message || "Failed to upload logo")
        } finally {
            setIsUploading(false)
        }
    }

    const handleClose = () => {
        setImageSrc(null)
        setZoom(1)
        onClose()
    }

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
            <DialogContent className="sm:max-w-md bg-zinc-950 border-zinc-800 text-white">
                <DialogHeader>
                    <DialogTitle>Upload Season Logo</DialogTitle>
                    <DialogDescription>
                        Upload and crop the season logo (1:1 square).
                    </DialogDescription>
                </DialogHeader>

                {!imageSrc ? (
                    <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-zinc-800 rounded-lg bg-zinc-900/50 hover:bg-zinc-900 transition-colors cursor-pointer relative h-64">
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
                                aspect={1} // 1:1 Square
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
                                Upload Logo
                            </Button>
                        </div>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    )
}
