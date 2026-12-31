"use client"

import { motion, HTMLMotionProps } from "framer-motion"
import { cn } from "@/lib/utils"
import { ReactNode } from "react"

// --- 1. Gamer Card: The Foundation ---
// Features: Glassmorphism, Animated Border Gradient, Scanline Texture, Hover Lift
interface GamerCardProps extends HTMLMotionProps<"div"> {
    children: ReactNode
    delay?: number
    allowOverflow?: boolean
}

export function GamerCard({ children, className, delay = 0, allowOverflow = false, ...props }: GamerCardProps) {
    return (
        <motion.div
            {...props}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: delay * 0.15, duration: 0.5, type: "spring" }}
            whileHover={{ y: -5, scale: 1.01 }}
            className={cn(
                "relative group rounded-xl bg-card/60 backdrop-blur-md border border-white/5",
                !allowOverflow && "overflow-hidden",
                "shadow-lg hover:shadow-primary/20",
                className
            )}
        >
            {/* Animated Gradient Border (Pseudo-element approach) - Toned down */}
            <div className="absolute inset-0 p-[1px] rounded-xl bg-gradient-to-br from-white/5 via-transparent to-primary/10 opacity-50 group-hover:opacity-100 group-hover:from-primary/30 group-hover:to-indigo-500/30 transition-all duration-500 z-0 pointer-events-none" />

            {/* Cyberpunk Grid Background Texture */}
            <div className="absolute inset-0 opacity-[0.03] z-0 pointer-events-none"
                style={{ backgroundImage: `linear-gradient(#333 1px, transparent 1px), linear-gradient(90deg, #333 1px, transparent 1px)`, backgroundSize: '32px 32px' }}
            />

            <div className={cn("relative z-20 h-full", allowOverflow && "overflow-visible")}>
                {children}
            </div>
        </motion.div>
    )
}

// --- 2. Tech Header: For Card Titles ---
export function GamerHeader({ icon, title, subtitle }: { icon?: ReactNode, title: string, subtitle?: string }) {
    return (
        <div className="flex items-center gap-3 mb-4 pb-2 border-b border-white/5 relative">
            {icon && (
                <div className="p-2 rounded-lg bg-primary/10 ring-1 ring-primary/20 shadow-[0_0_15px_-3px_rgba(var(--primary),0.3)]">
                    {icon}
                </div>
            )}
            <div>
                <h3 className="text-lg font-bold tracking-tight text-white uppercase">{title}</h3>
                {subtitle && <p className="text-xs text-zinc-500 font-mono uppercase tracking-wider">{subtitle}</p>}
            </div>
            {/* Decorative accent bar */}
            <div className="absolute bottom-[-1px] left-0 w-1/3 h-[1px] bg-gradient-to-r from-primary to-transparent" />
        </div>
    )
}

// --- 3. Neon Stat Block: High visibility stats ---
export function GamerStatBlock({ label, value, icon, color = "text-white", delay = 0 }: { label: string, value: string | number, icon?: ReactNode, color?: string, delay?: number }) {
    return (
        <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.5 + delay * 0.1 }}
            className="flex flex-col items-center justify-center p-4 rounded-lg bg-white/5 border border-white/5 hover:bg-white/10 transition-colors group relative overflow-hidden"
        >
            <div className={`absolute top-0 right-0 p-2 opacity-10 group-hover:opacity-20 transition-opacity ${color}`}>
                {icon}
            </div>

            <div className={cn("text-2xl md:text-3xl font-black tracking-tighter z-10 drop-shadow-lg", color)}>
                {value}
            </div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-semibold z-10 mt-1">
                {label}
            </div>
        </motion.div>
    )
}

// --- 4. Segmented Progress Bar ---
export function GamerProgressBar({ label, value, max = 10, colorClass = "bg-primary" }: { label: string, value: number, max?: number, colorClass?: string }) {
    const percentage = Math.min((value / max) * 100, 100);

    return (
        <div className="space-y-1 group">
            <div className="flex justify-between items-end text-sm">
                <span className="font-bold text-zinc-300 group-hover:text-white transition-colors">{label}</span>
                <span className="font-mono text-xs text-primary/80">Lvl {value}</span>
            </div>
            {/* Outline Container */}
            <div className="h-3 w-full bg-zinc-900/50 rounded-sm border border-white/10 relative overflow-hidden flex gap-[2px] p-[2px]">
                {/* We can do a continuous bar or segmented. Let's do a smooth bar with a 'glitch' overlay */}
                <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${percentage}%` }}
                    transition={{ duration: 1.5, ease: "circOut" }}
                    className={cn("h-full rounded-[1px] relative", colorClass)}
                >
                    <div className="absolute inset-0 bg-white/20 animate-pulse" />
                </motion.div>
            </div>
        </div>
    )
}

// --- 5. Cyber Badge: For Traits/Factions ---
export function GamerBadge({ children, variant = "neutral", className }: { children: ReactNode, variant?: "positive" | "negative" | "neutral" | "gold", className?: string }) {
    const variants = {
        positive: "bg-green-500/10 text-green-400 border-green-500/30 hover:bg-green-500/20 hover:border-green-400/50",
        negative: "bg-red-500/10 text-red-400 border-red-500/30 hover:bg-red-500/20 hover:border-red-400/50",
        neutral: "bg-blue-500/10 text-blue-400 border-blue-500/30 hover:bg-blue-500/20 hover:border-blue-400/50",
        gold: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30 hover:bg-yellow-500/20 hover:border-yellow-400/50",
    }

    return (
        <span className={cn(
            "px-2.5 py-1 rounded-sm text-xs font-bold uppercase tracking-wider border backdrop-blur-sm transition-all duration-300 cursor-default select-none",
            "shadow-[0_0_10px_-5px_currentColor]", // Glow effect based on text color
            variants[variant],
            className
        )}>
            {children}
        </span>
    )
}

// --- 6. Cyber Button ---
export function GamerButton({ children, onClick, variant = "primary", className, disabled = false }: { children: ReactNode, onClick?: () => void, variant?: "primary" | "secondary" | "destructive" | "ghost", className?: string, disabled?: boolean }) {
    const variants = {
        primary: "bg-primary text-white hover:bg-primary/90 shadow-[0_0_15px_-5px_rgba(var(--primary),0.5)]",
        secondary: "bg-white/10 text-white hover:bg-white/20 border border-white/10",
        destructive: "bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20 hover:border-red-500/40",
        ghost: "bg-transparent text-zinc-400 hover:text-white hover:bg-white/5"
    }

    return (
        <motion.button
            whileHover={{ scale: disabled ? 1 : 1.02 }}
            whileTap={{ scale: disabled ? 1 : 0.98 }}
            onClick={onClick}
            disabled={disabled}
            className={cn(
                "px-4 py-2 rounded-lg font-bold uppercase tracking-wider text-sm transition-all flex items-center justify-center cursor-pointer", // Added cursor-pointer
                "disabled:opacity-50 disabled:cursor-not-allowed",
                variants[variant],
                className
            )}
        >
            {children}
        </motion.button>
    )
}
