import { siteConfig } from "@/lib/site-config"
import { Terminal } from "lucide-react"
import Link from "next/link"

export function Footer() {
    return (
        <footer className="relative z-10 w-full border-t border-white/10 bg-black py-12 text-zinc-500 font-mono text-sm">
            <div className="container mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-8">
                <div className="md:col-span-2">
                    <div className="flex items-center gap-2 text-white mb-4">
                        <Terminal className="w-5 h-5 text-[var(--color-retro-amber)]" />
                        <span className="font-bold tracking-wider">{siteConfig.name}</span>
                    </div>
                    <p className="max-w-xs mb-6">
                        The ultimate Project Zomboid survival experience.
                        Persistent world, faction warfare, and pure roleplay elements.
                    </p>
                    <div className="text-xs opacity-50">
                        &copy; {new Date().getFullYear()} {siteConfig.name}. All rights reserved.
                    </div>
                </div>

                <div>
                    <h3 className="text-white font-bold mb-4 uppercase tracking-wider text-xs">Navigation</h3>
                    <ul className="space-y-2">
                        <li><Link href="/marketplace" className="hover:text-[var(--color-retro-cyan)] transition-colors">Marketplace</Link></li>
                        <li><Link href="/leaderboards" className="hover:text-[var(--color-retro-cyan)] transition-colors">Leaderboards</Link></li>
                        <li><Link href="/factions" className="hover:text-[var(--color-retro-cyan)] transition-colors">Factions</Link></li>
                        <li><Link href="/store" className="hover:text-[var(--color-retro-cyan)] transition-colors">Store</Link></li>
                    </ul>
                </div>

                <div>
                    <h3 className="text-white font-bold mb-4 uppercase tracking-wider text-xs">Community</h3>
                    <ul className="space-y-2">
                        <li><a href="#" className="hover:text-[#5865F2] transition-colors">Discord Server</a></li>
                        <li><a href="#" className="hover:text-white transition-colors">Server Rules</a></li>
                        <li><a href="#" className="hover:text-white transition-colors">Support Ticket</a></li>
                        <li><a href="#" className="hover:text-white transition-colors">Status Page</a></li>
                    </ul>
                </div>
            </div>
        </footer>
    )
}
