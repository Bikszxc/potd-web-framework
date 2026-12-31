"use client"

import { siteConfig } from "@/lib/site-config"
import { useState, useEffect } from "react"
import Image from "next/image"
import { createClient } from "@/utils/supabase/client"
import { Gamepad2, X, ArrowRight, CheckCircle2, LogOut } from "lucide-react"
import { useRouter } from "next/navigation"
import { linkAccount } from "@/actions/link-account"
import { type User } from "@supabase/supabase-js"

interface LandingNavbarProps {
    autoOpenStep?: number
}

export function LandingNavbar({ autoOpenStep }: LandingNavbarProps = {}) {
    const router = useRouter()
    const [showAuth, setShowAuth] = useState(false)
    const [loading, setLoading] = useState(false)
    const [activeTab, setActiveTab] = useState<"signin" | "signup">("signin")

    // Sign-up stepper state
    const [step, setStep] = useState(1)
    const [user, setUser] = useState<User | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [linkedUser, setLinkedUser] = useState<string | null>(null)

    const supabase = createClient()

    // Auto-open modal at the requested step (e.g. step 2 after Discord OAuth)
    useEffect(() => {
        if (autoOpenStep === 2) {
            const init = async () => {
                const { data: { user } } = await supabase.auth.getUser()
                if (user) {
                    setUser(user)
                    setActiveTab('signup')
                    setStep(2)
                    setShowAuth(true)
                }
            }
            init()
        }
    }, [])

    // Check if user is already authenticated (for step 2 of sign-up)
    useEffect(() => {
        const checkUser = async () => {
            const { data: { user } } = await supabase.auth.getUser()
            if (user) {
                setUser(user)
                // If user exists but no linked account, go to step 2
                if (activeTab === "signup") {
                    setStep(2)
                }
            }
        }
        if (showAuth) checkUser()
    }, [showAuth])

    const handleDiscordLogin = async () => {
        setLoading(true)
        const { error } = await supabase.auth.signInWithOAuth({
            provider: 'discord',
            options: {
                redirectTo: `${window.location.origin}/auth/callback`,
                scopes: 'guilds.members.read',
            },
        })
        if (error) {
            console.error(error)
            setLoading(false)
        }
    }

    const handleLinkSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        setLoading(true)
        setError(null)

        const formData = new FormData(e.currentTarget)
        const result = await linkAccount(formData)

        if (result?.error) {
            setError(result.error)
            setLoading(false)
        } else if (result?.success) {
            setLinkedUser(result.username)
            setStep(3)
            setLoading(false)
        }
    }

    const handleSignOut = async () => {
        await supabase.auth.signOut()
        setUser(null)
        setStep(1)
        setActiveTab("signin")
    }

    const handleClose = () => {
        setShowAuth(false)
        setError(null)
    }

    // Lock body scroll when modal is open
    useEffect(() => {
        document.body.style.overflow = showAuth ? "hidden" : ""
        return () => { document.body.style.overflow = "" }
    }, [showAuth])

    return (
        <div>
            <nav className="fixed top-0 left-0 right-0 z-[9999] backdrop-blur-md bg-black/60 border-b border-white/5">
                <div className="max-w-7xl mx-auto px-6 h-14 flex items-center justify-between">
                    {/* Logo */}
                    <div className="flex items-center gap-3">
                        <Image src={siteConfig.logo} alt={siteConfig.name} width={32} height={32} className="object-contain" />
                        <span className="font-display text-sm uppercase tracking-widest text-white/80 hidden sm:inline">
                            {siteConfig.name}
                        </span>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-3">
                        {siteConfig.discordUrl && (
                            <a
                                href={siteConfig.discordUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-2 px-4 py-2 text-sm font-mono text-white/70 hover:text-white border border-white/10 hover:border-[#5865F2]/50 hover:bg-[#5865F2]/10 transition-all duration-200"
                            >
                                <Image
                                    src="/icons/socials/discord.svg"
                                    alt="Discord"
                                    width={16}
                                    height={16}
                                    className="invert opacity-70 group-hover:opacity-100 transition-opacity"
                                />
                                Discord
                            </a>
                        )}
                        <button
                            onClick={() => { setShowAuth(true); setActiveTab("signin") }}
                            className="flex items-center gap-2 px-4 py-2 text-sm font-mono text-black bg-white hover:bg-white/90 transition-all duration-200"
                        >
                            Log In
                        </button>
                    </div>
                </div>
            </nav>

            {/* Auth Modal */}
            {showAuth && (
                <div
                    className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-in fade-in duration-200"
                    onClick={(e) => { if (e.target === e.currentTarget) handleClose() }}
                >
                    <div className="relative w-full max-w-sm mx-4 border border-white/10 bg-zinc-950 animate-in zoom-in-95 slide-in-from-bottom-4 duration-200">
                        {/* Close */}
                        <button
                            onClick={handleClose}
                            className="absolute top-4 right-4 text-zinc-500 hover:text-white transition-colors z-10"
                        >
                            <X className="w-5 h-5" />
                        </button>

                        {/* Header */}
                        <div className="text-center pt-8 px-8 pb-4">
                            <Image src={siteConfig.logo} alt={siteConfig.name} width={48} height={48} className="mx-auto mb-4" />
                        </div>

                        {/* Tab Switcher */}
                        <div className="flex border-b border-white/10 mx-8">
                            <button
                                onClick={() => { setActiveTab("signin"); setStep(1); setError(null) }}
                                className={`flex-1 pb-3 text-sm font-mono uppercase tracking-wider transition-colors ${activeTab === "signin"
                                    ? "text-white border-b-2 border-white"
                                    : "text-zinc-600 hover:text-zinc-400"
                                    }`}
                            >
                                Sign In
                            </button>
                            <button
                                onClick={() => { setActiveTab("signup"); setError(null) }}
                                className={`flex-1 pb-3 text-sm font-mono uppercase tracking-wider transition-colors ${activeTab === "signup"
                                    ? "text-white border-b-2 border-white"
                                    : "text-zinc-600 hover:text-zinc-400"
                                    }`}
                            >
                                Sign Up
                            </button>
                        </div>

                        {/* Content */}
                        <div className="p-8">
                            {/* ── SIGN IN TAB ── */}
                            {activeTab === "signin" && (
                                <div>
                                    <h2 className="font-display text-xl uppercase tracking-wider text-white text-center mb-1">
                                        Welcome Back
                                    </h2>
                                    <p className="font-mono text-xs text-zinc-500 text-center mb-6">
                                        Enter the safehouse. Your supplies are waiting.
                                    </p>
                                    <button
                                        onClick={handleDiscordLogin}
                                        disabled={loading}
                                        className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-[#5865F2] text-white font-mono text-sm hover:bg-[#4752C4] disabled:opacity-50 transition-colors"
                                    >
                                        <Gamepad2 className="w-5 h-5" />
                                        {loading ? "Connecting..." : "Login with Discord"}
                                    </button>
                                </div>
                            )}

                            {/* ── SIGN UP TAB ── */}
                            {activeTab === "signup" && (
                                <div>
                                    {/* Stepper */}
                                    <div className="flex justify-center gap-2 mb-6">
                                        {[1, 2, 3].map((s) => (
                                            <div
                                                key={s}
                                                className={`h-1 w-10 transition-colors duration-300 ${step >= s ? "bg-white" : "bg-zinc-800"
                                                    }`}
                                            />
                                        ))}
                                    </div>

                                    {/* Step 1: Connect Discord */}
                                    {step === 1 && (
                                        <div>
                                            <h2 className="font-display text-xl uppercase tracking-wider text-white text-center mb-1">
                                                New Survivor
                                            </h2>
                                            <p className="font-mono text-xs text-zinc-500 text-center mb-6">
                                                Join the hive. Link your account to start.
                                            </p>
                                            <button
                                                onClick={handleDiscordLogin}
                                                disabled={loading}
                                                className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-[#5865F2] text-white font-mono text-sm hover:bg-[#4752C4] disabled:opacity-50 transition-colors"
                                            >
                                                <Gamepad2 className="w-5 h-5" />
                                                {loading ? "Connecting..." : "Connect Discord"}
                                            </button>
                                            <p className="text-center text-[10px] text-zinc-600 mt-3 font-mono">
                                                We use Discord to sync your roles and avatar.
                                            </p>
                                        </div>
                                    )}

                                    {/* Step 2: Enter Linking Code */}
                                    {step === 2 && (
                                        <div>
                                            <h2 className="font-display text-xl uppercase tracking-wider text-white text-center mb-1">
                                                Verify Identity
                                            </h2>
                                            <p className="font-mono text-xs text-zinc-500 text-center mb-6">
                                                Enter the 6-digit code from the in-game chat.
                                            </p>

                                            {/* User preview */}
                                            {user && (
                                                <div className="flex items-center gap-3 p-3 bg-white/5 border border-white/10 mb-4">
                                                    {user.user_metadata.avatar_url && (
                                                        <Image
                                                            src={user.user_metadata.avatar_url}
                                                            alt=""
                                                            width={32}
                                                            height={32}
                                                            className="rounded-full"
                                                        />
                                                    )}
                                                    <div className="flex-1 overflow-hidden">
                                                        <p className="text-sm text-white font-mono truncate">
                                                            {user.user_metadata.full_name || user.user_metadata.name || "Discord User"}
                                                        </p>
                                                        <p className="text-[10px] text-zinc-500 truncate">{user.email}</p>
                                                    </div>
                                                </div>
                                            )}

                                            <form onSubmit={handleLinkSubmit} className="space-y-4">
                                                <input
                                                    name="code"
                                                    placeholder="e.g. A1B2C3"
                                                    required
                                                    autoFocus
                                                    className="w-full text-center text-lg tracking-[0.3em] uppercase py-4 bg-black border border-white/10 text-white font-mono placeholder:text-zinc-700 focus:border-white/30 focus:outline-none transition-colors"
                                                />
                                                {error && (
                                                    <p className="text-sm text-red-500 text-center font-mono">{error}</p>
                                                )}
                                                <button
                                                    type="submit"
                                                    disabled={loading}
                                                    className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-white text-black font-mono text-sm hover:bg-white/90 disabled:opacity-50 transition-colors"
                                                >
                                                    {loading ? "Verifying..." : "Verify Code"}
                                                </button>
                                            </form>

                                            <button
                                                onClick={handleSignOut}
                                                className="w-full flex items-center justify-center gap-2 mt-3 text-[11px] text-zinc-600 hover:text-red-400 font-mono transition-colors"
                                            >
                                                <LogOut className="w-3 h-3" />
                                                Not you? Sign out
                                            </button>
                                        </div>
                                    )}

                                    {/* Step 3: Success */}
                                    {step === 3 && (
                                        <div className="text-center">
                                            <CheckCircle2 className="w-12 h-12 text-green-500 mx-auto mb-4" />
                                            <h2 className="font-display text-xl uppercase tracking-wider text-white mb-1">
                                                Welcome, Survivor
                                            </h2>
                                            <p className="font-mono text-xs text-zinc-500 mb-2">
                                                Your accounts have been successfully linked.
                                            </p>

                                            <div className="bg-white/5 border border-white/10 p-4 my-6">
                                                <p className="text-[10px] text-zinc-500 font-mono uppercase">Linked to</p>
                                                <p className="text-xl font-display text-white mt-1">{linkedUser}</p>
                                            </div>

                                            <button
                                                onClick={() => router.push(`/${linkedUser}`)}
                                                className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-white text-black font-mono text-sm hover:bg-white/90 transition-colors"
                                            >
                                                Enter the Safezone
                                                <ArrowRight className="w-4 h-4" />
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="px-8 pb-6">
                            <p className="text-center text-[10px] text-zinc-700 font-mono">
                                We use Discord for authentication.
                            </p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}
