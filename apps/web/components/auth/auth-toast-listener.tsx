'use client';

import { useEffect } from 'react';
import { useSearchParams, useRouter, usePathname } from 'next/navigation';
import { toast } from 'sonner';
import { ShieldAlert, X } from 'lucide-react';

export function AuthToastListener() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        const authError = searchParams.get('auth_error');
        if (authError === 'not_logged_in') {
            toast.custom((t) => (
                <div className="relative group rounded-xl bg-[#0b1121]/80 backdrop-blur-xl border border-white/5 p-4 shadow-2xl flex items-center gap-4 min-w-[320px] overflow-hidden">
                    {/* Animated Gradient Border */}
                    <div className="absolute inset-0 p-[1px] rounded-xl bg-gradient-to-br from-primary/30 via-transparent to-indigo-500/30 opacity-100 z-0 pointer-events-none" />

                    {/* Cyberpunk Grid Background */}
                    <div className="absolute inset-0 opacity-[0.03] z-0 pointer-events-none"
                        style={{ backgroundImage: `linear-gradient(#333 1px, transparent 1px), linear-gradient(90deg, #333 1px, transparent 1px)`, backgroundSize: '16px 16px' }}
                    />

                    {/* Icon section */}
                    <div className="relative z-10 p-2 rounded-lg bg-primary/10 ring-1 ring-primary/20 shadow-[0_0_15px_-3px_rgba(254,212,5,0.3)] shrink-0">
                        <ShieldAlert className="w-5 h-5 text-primary" />
                    </div>

                    {/* Text section */}
                    <div className="relative z-10 flex-1">
                        <h3 className="text-xs font-black uppercase tracking-[0.2em] text-white">Access Denied</h3>
                        <p className="text-[10px] text-zinc-400 font-medium leading-relaxed mt-0.5 uppercase tracking-wider">
                            Authentication required for this sector.
                        </p>
                    </div>

                    <button
                        onClick={() => toast.dismiss(t)}
                        className="relative z-10 p-1 hover:bg-white/5 rounded-full transition-colors text-zinc-500 hover:text-white"
                    >
                        <X className="w-4 h-4" />
                    </button>

                    {/* Left Accent Bar */}
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-[2px] h-3/4 bg-primary rounded-full shadow-[0_0_10px_rgba(254,212,5,0.5)]" />
                </div>
            ), {
                duration: 6000,
                position: 'bottom-right'
            });

            // Clean up the URL
            const params = new URLSearchParams(searchParams.toString());
            params.delete('auth_error');
            const newQuery = params.toString() ? `?${params.toString()}` : '';
            router.replace(`${pathname}${newQuery}`, { scroll: false });
        }
    }, [searchParams, router, pathname]);

    return null;
}
