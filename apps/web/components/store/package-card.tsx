'use client';

import { TebexPackage } from '@/types/tebex';
import { GamerCard, GamerButton, GamerBadge } from '@/components/ui/gamer-ui';
import { Skeleton } from '@/components/ui/skeleton';
import { useState } from 'react';
import { Loader2, ShoppingCart, Check } from 'lucide-react';
import { toast } from 'sonner';
import { CheckoutDialog } from './checkout-dialog';
import { TermsConfirmationDialog } from './terms-confirmation-dialog';
import { PurchaseSuccessDialog } from './purchase-success-dialog';
import { cn } from '@/lib/utils';

// Removed milestoneLevels and currentSpend as they are no longer needed here
interface PackageCardProps {
    pkg: TebexPackage;
    rankColor?: string;
    perks?: string[];
    purchasesEnabled?: boolean;
    isSuggested?: boolean;
    // Lock props
    isGlobalLock?: boolean;
    setGlobalLock?: (locked: boolean) => void;
}

export function PackageCard({
    pkg,
    rankColor,
    perks = [],
    purchasesEnabled = true,
    isSuggested = false,
    isGlobalLock = false,
    setGlobalLock
}: PackageCardProps) {

    const [loading, setLoading] = useState(false);
    const [basketIdent, setBasketIdent] = useState<string | null>(null);
    const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
    const [imageLoaded, setImageLoaded] = useState(false);

    // New Dialog States
    const [showTerms, setShowTerms] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);

    const handleBuyClick = () => {
        if (isGlobalLock && !loading) return; // Prevent if locked by another
        // Simple entry point - logic moved to dialogs
        setShowTerms(true);
    };

    const handleTermsConfirmed = async () => {
        setLoading(true);
        setGlobalLock?.(true); // Lock others
        try {
            const res = await fetch('/api/tebex/checkout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ packageId: pkg.id }),
            });

            const data = await res.json();

            if (!res.ok) {
                throw new Error(data.error || 'Checkout failed');
            }

            if (data.basketIdent) {
                setBasketIdent(data.basketIdent);
                setIsCheckoutOpen(true);
            }
        } catch (error: any) {
            toast.error(error.message || 'Checkout failed');
            setLoading(false);
            setGlobalLock?.(false); // Unlock on failure
        }
    };

    const handlePaymentSuccess = () => {
        setIsCheckoutOpen(false);
        setGlobalLock?.(false); // Unlock on success (before reload)
        setShowSuccess(true);
    };

    const handleCheckoutClose = (open: boolean) => {
        setIsCheckoutOpen(open);
        if (!open) {
            setLoading(false);
            setGlobalLock?.(false); // Unlock on cancel/close
        }
    };

    const handleSuccessClose = () => {
        setShowSuccess(false);
        window.location.reload(); // Reload to refresh perks/state
    };

    // Calculate dynamic styles based on rank color
    const glowStyle = rankColor ? {
        filter: `drop-shadow(0 0 15px ${rankColor}80) drop-shadow(0 0 30px ${rankColor}40)`
    } : {};

    const textStyle = rankColor ? {
        color: rankColor,
        textShadow: `0 0 20px ${rankColor}80`
    } : {};

    // Disable if global lock is active AND we are NOT the ones loading
    // Also disable if loading (our own) or purchases disabled
    const isDisabled = !purchasesEnabled || loading || (isGlobalLock && !loading);

    return (
        <div className="flex flex-col h-full bg-transparent group">
            {/* Top Image Section - Shrink-wrapped to image to ensure text stays 'inside' regardless of aspect ratio */}
            <div className="relative w-[120%] -ml-[10%] transition-transform duration-500 scale-100 group-hover:scale-105 z-0 group-hover:z-10 flex flex-col items-center">
                {!imageLoaded && pkg.image && (
                    <div className="w-[75%] aspect-square mb-4">
                        <Skeleton className="w-full h-full bg-zinc-800/30 rounded-2xl" />
                    </div>
                )}

                {pkg.image ? (
                    <img
                        src={pkg.image}
                        alt={pkg.name}
                        onLoad={() => setImageLoaded(true)}
                        className={cn(
                            "w-full h-auto object-contain drop-shadow-2xl transition-all duration-700",
                            imageLoaded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
                        )}
                        style={glowStyle}
                    />
                ) : (
                    <div className="w-full aspect-[4/5] bg-white/5 rounded-lg flex items-center justify-center">
                        <span className="text-zinc-500">No Image</span>
                    </div>
                )}

                {/* Sale Badge */}
                {pkg.sale?.active && (
                    <div className={cn(
                        "absolute top-4 right-4 z-20 transition-all duration-700 delay-200",
                        imageLoaded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
                    )}>
                        <GamerBadge variant="gold" className="shadow-black/80 shadow-lg border-yellow-500/50">Sale</GamerBadge>
                    </div>
                )}

                {isSuggested && (
                    <div className={cn(
                        "absolute top-8 right-10 rotate-45 z-30 pointer-events-none transition-all duration-700 delay-300",
                        imageLoaded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
                    )}>
                        <GamerBadge variant="positive" className="text-[10px] text-white border-yellow-500 bg-gradient-to-tl from-amber-500 to-yellow-500 shadow-[0_0_15px_rgba(var(--primary),0.4)] ring-1 ring-white/30 backdrop-blur-sm">
                            Suggested
                        </GamerBadge>
                    </div>
                )}

                {/* Name Overlay - Integrated into the image at the bottom center */}
                <div className={cn(
                    "absolute bottom-12 left-0 right-0 flex justify-center z-20 pointer-events-none transition-all duration-700 delay-100",
                    imageLoaded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
                )}>
                    <h3
                        className="text-xl font-black font-display text-white uppercase text-center px-4 leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.8)]"
                        style={textStyle}
                    >
                        {pkg.name}
                    </h3>
                </div>
            </div>

            {/* Bottom Footer Section - Separate Card with Gamer Styling */}
            <div className="mt-2 relative group/footer rounded-xl bg-card/60 backdrop-blur-md border border-white/5 shadow-lg hover:shadow-primary/20 transition-all duration-300 w-full max-w-[250px] mx-auto">
                {/* Animated Gradient Border Effect */}
                <div className="absolute inset-0 p-[1px] rounded-xl bg-gradient-to-br from-white/5 via-transparent to-primary/10 opacity-50 group-hover/footer:opacity-100 group-hover/footer:from-primary/30 group-hover/footer:to-indigo-500/30 transition-all duration-500 z-0 pointer-events-none" />

                <div className="relative z-10 p-4 flex flex-col gap-3 items-center">
                    <div className="text-center relative px-2">
                        <span className="text-2xl font-black text-white font-display tracking-tight text-shadow-glow">
                            {pkg.currency} {pkg.total_price}
                        </span>
                    </div>

                    {/* Perks List - Centered and Styled like Milestones */}
                    {perks.length > 0 && (
                        <div className={cn(
                            "w-full flex flex-col items-center gap-2 transition-all duration-700 delay-500 -mt-2",
                            imageLoaded ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
                        )}>
                            {perks.map((perk, i) => (
                                <div key={i} className="flex items-center gap-2 group/perk-item">
                                    <div
                                        className="w-1.5 h-1.5 rounded-full shrink-0 shadow-[0_0_8px_rgba(255,255,255,0.3)]"
                                        style={{ backgroundColor: rankColor || 'var(--primary)' }}
                                    />
                                    <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider leading-tight group-hover/perk-item:text-zinc-200 transition-colors text-center">
                                        {perk}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}

                    <GamerButton
                        onClick={handleBuyClick}
                        disabled={isDisabled}
                        className={cn(
                            "w-full h-10 text-sm font-bold tracking-widest uppercase shadow-lg",
                            isDisabled && purchasesEnabled ? 'opacity-75 cursor-not-allowed' : '',
                            !purchasesEnabled ? 'opacity-50 grayscale' : 'shadow-primary/20'
                        )}
                        variant={purchasesEnabled && !isDisabled ? "primary" : "secondary"}
                    >
                        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                        {loading ? 'WAIT...' : (purchasesEnabled ? 'PURCHASE' : 'DISABLED')}
                    </GamerButton>
                </div>
            </div>

            <TermsConfirmationDialog
                isOpen={showTerms}
                onOpenChange={setShowTerms}
                onConfirm={handleTermsConfirmed}
                packageName={pkg.name}
                price={`${pkg.currency} ${pkg.total_price}`}
            />

            <CheckoutDialog
                isOpen={isCheckoutOpen}
                onOpenChange={handleCheckoutClose}
                basketIdent={basketIdent}
                onPaymentSuccess={handlePaymentSuccess}
            />

            <PurchaseSuccessDialog
                isOpen={showSuccess}
                onClose={handleSuccessClose}
                packageName={pkg.name}
                packageId={Number(pkg.id)}
            />
        </div>
    );
}
