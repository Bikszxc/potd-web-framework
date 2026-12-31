"use client"

import { siteConfig } from "@/lib/site-config"
import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import { cn } from "@/lib/utils"
import { UserNav } from "@/components/navigation/user-nav"
import { Home, Trophy, ShoppingBag, Users, User, ScrollText, Shield, ChevronDown, Sparkles, Store, Flag, Gift } from "lucide-react"
import { useState } from "react"

const NAV_ITEMS = [
    { label: "Home", href: "/", icon: Home },

    { label: "Leaderboards", href: "/leaderboards", icon: Trophy },
    { label: "Pineapple Pass", href: "/pineapple-pass", icon: Gift },
    {
        label: "Store",
        href: "#", // Parent item doesn't navigate on its own usually if it's a dropdown, but we can make it toggle
        icon: ShoppingBag,
        children: [
            { label: "Rank Store", href: "/store", icon: Store },
            { label: "Cosmetics Store", href: "/marketplace", icon: Sparkles },
        ]
    },
    { label: "Factions", href: "/factions", icon: Flag },
]

interface SidebarUiProps {
    userProfile: any
    className?: string
    onNavClick?: () => void
}

export function SidebarUi({ userProfile, className, onNavClick }: SidebarUiProps) {
    const pathname = usePathname()
    // Open the store dropdown by default if we are on a store page
    const [openDropdowns, setOpenDropdowns] = useState<string[]>(
        pathname.startsWith("/store") || pathname.startsWith("/marketplace") ? ["Store"] : []
    )

    const toggleDropdown = (label: string) => {
        setOpenDropdowns(prev =>
            prev.includes(label)
                ? prev.filter(item => item !== label)
                : [...prev, label]
        )
    }

    // Add Profile link dynamically
    const navLinks = [...NAV_ITEMS]
    if (userProfile) {
        navLinks.push({ label: "Profile", href: `/${userProfile.pz_username}`, icon: User })
        if (userProfile.isAdmin) {
            navLinks.push({ label: "Admin", href: "/admin", icon: Shield })
        }
    }

    // Determine if a parent item is active (based on children)
    const isParentActive = (item: any) => {
        if (!item.children) return false;
        return item.children.some((child: any) => pathname === child.href)
    }

    return (
        <aside className={cn(
            "fixed left-0 top-0 h-screen w-64 bg-background/80 backdrop-blur-xl border-r border-border/40 z-50 flex flex-col overflow-hidden",
            className
        )}>
            {/* Texture & Ambient Glow */}
            <div className="absolute inset-0 pointer-events-none z-0">
                {/* Cyberpunk Grid Overlay */}
                <div
                    className="absolute inset-0 opacity-[0.03]"
                    style={{
                        backgroundImage: `linear-gradient(to right, #888 1px, transparent 1px), linear-gradient(to bottom, #888 1px, transparent 1px)`,
                        backgroundSize: '24px 24px'
                    }}
                />

                {/* Tech Scanline Effect (Subtle) */}
                <div
                    className="absolute inset-0 opacity-[0.02]"
                    style={{
                        background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, #000 3px)'
                    }}
                />

                {/* Animated Glow Blobs */}
                <div className="absolute -top-[20%] -left-[20%] w-[140%] h-[40%] bg-primary/10 blur-[100px] rounded-full mix-blend-screen animate-pulse-slow" />
                <div className="absolute top-[40%] -right-[50%] w-[80%] h-[60%] bg-indigo-500/10 blur-[120px] rounded-full mix-blend-screen" />
                <div className="absolute bottom-[-10%] left-[-20%] w-[100%] h-[30%] bg-primary/5 blur-[80px] rounded-full mix-blend-screen" />
            </div>

            {/* Logo Section */}
            <div className="relative z-10 h-24 flex items-center px-6 border-b border-border/40">
                <Link href="/" className="flex items-center gap-3 group" onClick={onNavClick}>
                    <motion.div
                        whileHover={{ scale: 1.1, rotate: 5 }}
                        transition={{ type: "spring", stiffness: 400, damping: 10 }}
                    >
                        <Image
                            src={siteConfig.logo}
                            alt={siteConfig.name}
                            width={42}
                            height={42}
                            className="object-contain drop-shadow-[0_0_15px_rgba(255,255,255,0.1)]"
                        />
                    </motion.div>
                    <div className="flex flex-col">
                        <span className="font-bold text-md uppercase tracking-tighter leading-none group-hover:text-primary transition-colors">
                            {siteConfig.name}
                        </span>
                        <span className="text-[0.5rem] uppercase tracking-widest text-muted-foreground group-hover:text-primary/80 transition-colors">
                            {siteConfig.tagline}
                        </span>
                    </div>
                </Link>
            </div>

            {/* Navigation Links */}
            <nav className="relative z-10 flex-1 py-8 px-4 space-y-2 overflow-y-auto scrollbar-none">
                {navLinks.map((item, index) => {
                    const isActive = pathname === item.href
                    const isComingSoon = (item as any).comingSoon
                    const hasChildren = (item as any).children && (item as any).children.length > 0
                    const isOpen = openDropdowns.includes(item.label)
                    const isActiveParent = isParentActive(item)

                    // Parent Item Content
                    const Content = (
                        <div className="flex items-center justify-between w-full">
                            <div className="flex items-center gap-4 min-w-0">
                                <item.icon className={cn(
                                    "h-5 w-5 transition-transform duration-300",
                                    !isComingSoon && "group-hover:scale-110",
                                    (isActive || isActiveParent) ? "text-primary-foreground" : "text-current"
                                )} />

                                <span className={cn(
                                    "text-sm tracking-wide z-10 truncate",
                                    (isActive || isActiveParent) && "font-semibold"
                                )}>
                                    {item.label}
                                </span>
                            </div>

                            {isComingSoon && (
                                <div className="ml-2 flex-shrink-0">
                                    <div className="px-1 py-0 rounded-sm bg-white/[0.03] border border-white/10">
                                        <span className="text-[6.5px] font-medium uppercase tracking-[0.05em] text-muted-foreground/40 leading-tight block">
                                            Locked
                                        </span>
                                    </div>
                                </div>
                            )}

                            {hasChildren && (
                                <ChevronDown className={cn(
                                    "h-4 w-4 transition-transform duration-200",
                                    isOpen && "rotate-180",
                                    (isActive || isActiveParent) ? "text-primary-foreground/80" : "text-muted-foreground"
                                )} />
                            )}
                        </div>
                    )

                    // Wrapper Style
                    const wrapperClass = cn(
                        "flex flex-col gap-1 px-4 py-3 rounded-lg relative overflow-hidden transition-all duration-300 cursor-pointer select-none",
                        (isActive || isActiveParent)
                            ? "text-primary-foreground"
                            : isComingSoon
                                ? "text-muted-foreground/50 cursor-not-allowed"
                                : "text-muted-foreground hover:text-foreground"
                    )

                    const ActiveBackground = (
                        // Active Background & Glow
                        (isActive || isActiveParent) && (
                            <motion.div
                                layoutId="sidebar-active-tab"
                                className="absolute inset-0 bg-primary z-[-1]"
                                transition={{ type: "spring", stiffness: 300, damping: 30 }}
                            />
                        )
                    )

                    const HoverBackground = (
                        // Hover Effect (Non-active, Non-comingsoon)
                        (!isActive && !isActiveParent && !isComingSoon) && (
                            <div className="absolute inset-0 bg-secondary/40 scale-x-0 group-hover:scale-x-100 transition-transform origin-left duration-300 rounded-lg z-[-1]" />
                        )
                    )

                    if (hasChildren) {
                        return (
                            <div key={item.label} className="flex flex-col gap-1">
                                <motion.div
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.1 + index * 0.05 }}
                                    className={wrapperClass}
                                    onClick={() => toggleDropdown(item.label)}
                                >
                                    {ActiveBackground}
                                    {HoverBackground}
                                    {Content}
                                    {/* Active Indicator Bar */}
                                    {(isActive || isActiveParent) && (
                                        <motion.div
                                            layoutId="active-indicator"
                                            className="absolute left-0 top-6 -translate-y-1/2 w-1 h-6 bg-white rounded-r-full shadow-[0_0_10px_rgba(255,255,255,0.5)]"
                                        />
                                    )}
                                </motion.div>

                                <AnimatePresence>
                                    {isOpen && (
                                        <motion.div
                                            initial={{ height: 0, opacity: 0 }}
                                            animate={{ height: "auto", opacity: 1 }}
                                            exit={{ height: 0, opacity: 0 }}
                                            className="overflow-hidden"
                                        >
                                            <div className="flex flex-col gap-1 pl-4 border-l border-white/10 ml-6 my-1">
                                                {(item as any).children.map((child: any) => {
                                                    const isChildActive = pathname === child.href
                                                    const ChildIcon = child.icon
                                                    return (
                                                        <Link
                                                            key={child.href}
                                                            href={child.href}
                                                            onClick={onNavClick}
                                                            className={cn(
                                                                "flex items-center gap-3 px-3 py-2 rounded-md transition-colors text-sm",
                                                                isChildActive
                                                                    ? "text-primary bg-primary/10 font-medium"
                                                                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/30"
                                                            )}
                                                        >
                                                            {ChildIcon && <ChildIcon className="h-4 w-4" />}
                                                            {child.label}
                                                        </Link>
                                                    )
                                                })}
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        )
                    }

                    if (isComingSoon) {
                        return (
                            <div key={item.label} className="block relative group">
                                <motion.div
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.1 + index * 0.05 }}
                                    className={wrapperClass}
                                >
                                    {HoverBackground}
                                    {Content}
                                </motion.div>
                            </div>
                        )
                    }

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className="block relative group"
                            onClick={onNavClick}
                        >
                            <motion.div
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.1 + index * 0.05 }}
                                className={wrapperClass}
                            >
                                {ActiveBackground}
                                {HoverBackground}
                                {Content}
                                {/* Active Indicator Bar */}
                                {isActive && (
                                    <motion.div
                                        layoutId="active-indicator"
                                        className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-white rounded-r-full shadow-[0_0_10px_rgba(255,255,255,0.5)]"
                                    />
                                )}
                            </motion.div>
                        </Link>
                    )
                })}
            </nav>

            {/* User Section (Redesigned Wrapper) */}
            <div className="relative z-10 p-4">
                <div className="bg-secondary/20 border border-border/50 rounded-xl overflow-hidden backdrop-blur-md transition-all hover:bg-secondary/40 hover:border-primary/30">
                    <UserNav user={userProfile} aestheticMode={true} />
                </div>
            </div>
        </aside>
    )
}
