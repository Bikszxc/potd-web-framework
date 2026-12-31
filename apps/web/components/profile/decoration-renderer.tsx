"use client"

import { cn } from "@/lib/utils"
import { motion } from "framer-motion"
import Image from "next/image"
import { useState, useEffect, useRef } from "react"

export type DecorationEffectType =
    | 'static'
    | 'pulse'
    | 'breathe'
    | 'glow'
    | 'neon'
    | 'shine'
    | 'glitch'
    | 'chromatic'
    | 'shake'
    | 'spin'
    | 'rainbow'
    | 'scanlines'
    | 'scanner'
    | 'holographic'
    | 'vignette_pulse'
    | 'rgb_shift'
    | 'noise'

export interface DecorationMetadata {
    effect?: DecorationEffectType
    intensity?: number // 0-1
    color?: string
    speed?: number // Multiplier (1 = normal)
    scale?: number // Optional Base Scale
    static_frame_url?: string
}

interface DecorationRendererProps {
    src: string
    alt?: string
    metadata?: DecorationMetadata
    className?: string
    animatedOnHover?: boolean
    staticMode?: boolean
    hovering?: boolean
}

export function DecorationRenderer({
    src,
    alt = "Decoration",
    metadata = {},
    className,
    staticMode = false,
    animatedOnHover = false,
    hovering = false
}: DecorationRendererProps) {
    // We still use uniqueKey to force React to remount the component,
    // but we WON'T append it to the URL to avoid cache busting.
    const [uniqueKey, setUniqueKey] = useState(0)
    const [isLoaded, setIsLoaded] = useState(false)

    // Auto-generated static frame (for single-file GIFs)
    const [generatedStaticSrc, setGeneratedStaticSrc] = useState<string | null>(null)
    const canvasRef = useRef<HTMLCanvasElement>(null)

    // Force re-mount on hover start to reset GIF
    useEffect(() => {
        if (hovering) {
            setUniqueKey(Date.now())
            setIsLoaded(false)
        } else {
            setIsLoaded(false)
        }
    }, [hovering])

    // Generate Static Frame if needed
    const explicitStaticUrl = metadata.static_frame_url
    const effectiveStaticUrl = explicitStaticUrl || generatedStaticSrc

    useEffect(() => {
        // Only generate if we need it (animatedOnHover is true, but no explicit static url provided)
        if (animatedOnHover && !explicitStaticUrl && src) {
            const img = new window.Image()
            img.crossOrigin = "anonymous" // Try to request CORS access
            img.src = src
            img.onload = () => {
                try {
                    const canvas = document.createElement('canvas')
                    canvas.width = img.naturalWidth
                    canvas.height = img.naturalHeight
                    const ctx = canvas.getContext('2d')
                    if (ctx) {
                        ctx.drawImage(img, 0, 0)
                        const dataUrl = canvas.toDataURL('image/png')
                        setGeneratedStaticSrc(dataUrl)
                    }
                } catch (e) {
                    console.warn("Could not generate static frame (likely CORS):", e)
                }
            }
        }
    }, [src, animatedOnHover, explicitStaticUrl])


    // Default config
    const effect = staticMode ? 'static' : (metadata.effect || 'static')
    const intensity = metadata.intensity ?? 1
    const color = metadata.color || '#fbbf24' // Default gold
    const speed = metadata.speed ?? 1
    const scale = metadata.scale ?? 1

    // ... (variants definitions) ...
    const pulseVariants = {
        animate: {
            scale: [1, 1.05, 1],
            opacity: [1, 0.9, 1],
            transition: {
                duration: 2 / speed,
                repeat: Infinity,
                ease: "easeInOut"
            }
        }
    }

    const breatheVariants = {
        animate: {
            opacity: [0.8, 1, 0.8],
            scale: [0.98, 1.02, 0.98],
            transition: {
                duration: 4 / speed,
                repeat: Infinity,
                ease: "easeInOut"
            }
        }
    }

    const spinVariants = {
        animate: {
            rotate: 360,
            transition: {
                duration: 10 / speed,
                repeat: Infinity,
                ease: "linear"
            }
        }
    }

    const shakeVariants = {
        animate: {
            x: [0, -2, 2, -2, 1, 0],
            y: [0, 1, -1, 2, -1, 0],
            transition: {
                duration: 0.5 / speed,
                repeat: Infinity,
                repeatDelay: 2
            }
        }
    }

    // CSS Effects (Glow, Neon, etc)
    const getStyle = () => {
        const baseStyle: any = {
            transform: `scale(${scale})`
        }

        switch (effect) {
            case 'glow':
                return {
                    ...baseStyle,
                    filter: `drop-shadow(0 0 ${8 * intensity}px ${color})`
                }
            case 'neon':
                return {
                    ...baseStyle,
                    filter: `drop-shadow(0 0 ${5 * intensity}px ${color}) drop-shadow(0 0 ${10 * intensity}px ${color})`
                }
            case 'chromatic':
                // Complex CSS needed, simplified for inline
                return baseStyle
            case 'vignette_pulse':
                return {
                    ...baseStyle,
                    boxShadow: `inset 0 0 ${40 * intensity}px rgba(0,0,0,${0.8 * intensity})`,
                }
            case 'holographic':
                return {
                    ...baseStyle,
                    filter: `hue-rotate(0deg) brightness(1.2) contrast(1.2)`,
                }
            default:
                return baseStyle
        }
    }

    // Render Wrapper
    const Wrapper = effect === 'spin' || effect === 'pulse' || effect === 'breathe' || effect === 'shake'
        ? motion.div
        : 'div'

    const variants =
        effect === 'pulse' ? pulseVariants :
            effect === 'breathe' ? breatheVariants :
                effect === 'spin' ? spinVariants :
                    effect === 'shake' ? shakeVariants : undefined

    return (
        <div className={cn("relative w-full h-full flex items-center justify-center", className)}>

            {/* Special Background Effects layer */}
            {effect === 'rainbow' && !staticMode && (
                <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-red-500 via-green-500 to-blue-500 blur-md opacity-50 animate-spin-slow" />
            )}

            {effect === 'glitch' && !staticMode && (
                <>
                    <Image src={src} alt="" fill className="object-contain opacity-50 translate-x-[2px] animate-pulse text-red-500 mix-blend-screen" unoptimized />
                    <Image src={src} alt="" fill className="object-contain opacity-50 -translate-x-[2px] animate-ping text-blue-500 mix-blend-screen" unoptimized />
                </>
            )}

            {/* Scanlines Effect */}
            {effect === 'scanlines' && !staticMode && (
                <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden opacity-20">
                    <div className="absolute inset-0" style={{
                        backgroundImage: "linear-gradient(to bottom, rgba(255,255,255,0), rgba(255,255,255,0) 50%, rgba(0,0,0,0.2) 50%, rgba(0,0,0,0.2))",
                        backgroundSize: "100% 4px"
                    }} />
                    <motion.div
                        animate={{ y: ["0%", "100%"] }}
                        transition={{ duration: 10 / speed, repeat: Infinity, ease: "linear" }}
                        className="absolute inset-0 h-[200%] w-full bg-gradient-to-b from-transparent via-white/5 to-transparent pointer-events-none"
                    />
                </div>
            )}

            {/* Scanner Effect */}
            {effect === 'scanner' && !staticMode && (
                <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden">
                    <motion.div
                        animate={{ y: ["-100%", "200%"] }}
                        transition={{ duration: 3 / speed, repeat: Infinity, ease: "linear" }}
                        className="absolute top-0 left-0 right-0 h-10 bg-gradient-to-b from-transparent via-primary/40 to-transparent blur-sm"
                        style={{ opacity: intensity }}
                    />
                </div>
            )}

            {/* Holographic Shift */}
            {effect === 'holographic' && !staticMode && (
                <div className="absolute inset-0 pointer-events-none z-20 opacity-40 mix-blend-color-dodge">
                    <motion.div
                        animate={{
                            backgroundPosition: ["0% 0%", "100% 100%"],
                        }}
                        transition={{ duration: 5 / speed, repeat: Infinity, ease: "linear" }}
                        className="absolute inset-0 bg-gradient-to-tr from-blue-500 via-purple-500 to-pink-500 bg-[length:200%_200%]"
                    />
                </div>
            )}

            {/* RGB Shift (Glitch) */}
            {effect === 'rgb_shift' && !staticMode && (
                <>
                    <motion.div
                        animate={{
                            x: [-2, 2, -1],
                        }}
                        transition={{ duration: 0.2 / speed, repeat: Infinity }}
                        className="absolute inset-0 z-10 mix-blend-screen opacity-60 pointer-events-none"
                    >
                        <Image
                            src={src}
                            alt=""
                            fill
                            className={cn("object-contain filter hue-rotate(90deg)", className)}
                            unoptimized
                        />
                    </motion.div>
                    <motion.div
                        animate={{
                            x: [2, -2, 1],
                        }}
                        transition={{ duration: 0.25 / speed, repeat: Infinity }}
                        className="absolute inset-0 z-10 mix-blend-screen opacity-60 pointer-events-none"
                    >
                        <Image
                            src={src}
                            alt=""
                            fill
                            className={cn("object-contain filter hue-rotate(-90deg)", className)}
                            unoptimized
                        />
                    </motion.div>
                </>
            )}

            {/* Noise / Grain */}
            {effect === 'noise' && !staticMode && (
                <div className="absolute inset-0 pointer-events-none z-20 opacity-[0.08]" style={{ opacity: 0.08 * intensity }}>
                    <div className="absolute inset-0 bg-repeat opacity-50"
                        style={{
                            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`
                        }}
                    />
                </div>
            )}

            {effect === 'vignette_pulse' && !staticMode && (
                <motion.div
                    animate={{ opacity: [0.5, 0.8, 0.5] }}
                    transition={{ duration: 3 / speed, repeat: Infinity, ease: "easeInOut" }}
                    className="absolute inset-0 z-20 pointer-events-none shadow-[inset_0_0_100px_rgba(0,0,0,1)]"
                    style={{ boxShadow: `inset 0 0 ${80 * intensity}px rgba(0,0,0,1)` }}
                />
            )}

            {/* Main Image Logic */}
            {animatedOnHover && effectiveStaticUrl ? (
                <>
                    {/* Render STATIC FRAME with fade transition */}
                    <div
                        className={cn(
                            "absolute inset-0 z-20 transition-opacity duration-300",
                            (hovering && isLoaded) ? "opacity-0" : "opacity-100",
                            (hovering && isLoaded) && "pointer-events-none"
                        )}
                        style={{ transform: `scale(${scale})` }}
                    >
                        {generatedStaticSrc && !metadata.static_frame_url ? (
                            <img
                                src={effectiveStaticUrl}
                                alt={alt}
                                className={cn("w-full h-full object-contain", className)}
                            />
                        ) : (
                            <Image
                                src={effectiveStaticUrl}
                                alt={alt}
                                fill
                                className={cn("object-contain", className)}
                                unoptimized
                                priority
                            />
                        )}
                    </div>

                    {/* Render ANIMATED FRAME with fade transition */}
                    {hovering && (
                        <Wrapper
                            key={`animated-frame-${uniqueKey}`} // Force remount to reset GIF (from cache)
                            className="relative w-full h-full z-10"
                            variants={variants as any}
                            animate="animate"
                            style={getStyle()}
                        >
                            <img
                                src={src} // NO query param! 
                                alt={alt}
                                className={cn(
                                    "w-full h-full object-contain transition-opacity duration-300",
                                    effect === 'shine' && "animate-shine-swipe",
                                    !isLoaded ? "opacity-0" : "opacity-100",
                                    className
                                )}
                                onLoad={() => {
                                    // Small buffer to allow paint
                                    setTimeout(() => {
                                        setIsLoaded(true)
                                    }, 100)
                                }}
                            />
                        </Wrapper>
                    )}
                </>
            ) : (
                /* Standard Behavior (Always Active) used if fallback fails or no static intent */
                // @ts-ignore
                <Wrapper
                    className="relative w-full h-full"
                    variants={variants as any} // @ts-ignore
                    animate={!staticMode ? "animate" : undefined}
                    style={getStyle()}
                >
                    <Image
                        src={src}
                        alt={alt}
                        fill
                        className={cn(
                            "object-contain",
                            effect === 'shine' && !staticMode && "animate-shine-swipe",
                            className
                        )}
                        priority
                        unoptimized
                    />

                    {effect === 'shine' && !staticMode && (
                        <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/50 to-transparent -translate-x-full animate-[shimmer_2s_infinite]" />
                    )}
                </Wrapper>
            )}
        </div>
    )
}
