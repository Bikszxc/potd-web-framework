'use client';

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Loader2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import Tebex from '@tebexio/tebex.js';
import { toast } from 'sonner';

interface CheckoutDialogProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    basketIdent: string | null;
    onPaymentSuccess?: () => void;
}

export function CheckoutDialog({ isOpen, onOpenChange, basketIdent, onPaymentSuccess }: CheckoutDialogProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [rendered, setRendered] = useState(false);
    const initializingRef = useRef<string | null>(null);
    const successRef = useRef(false); // Track success to prevent reload

    // Initialize and Render
    useEffect(() => {
        // Guard against double-init (Strict Mode) or duplicate calls
        if (!isOpen || !basketIdent || initializingRef.current === basketIdent) return;

        initializingRef.current = basketIdent;
        successRef.current = false; // Reset success state on new init
        setRendered(false);

        const timer = setTimeout(() => {
            if (containerRef.current && Tebex) {
                try {
                    // console.log('[CheckoutDialog] Rendering Tebex checkout:', basketIdent);

                    if (containerRef.current) {
                        containerRef.current.innerHTML = '';
                    }

                    Tebex.checkout.init({
                        ident: basketIdent,
                        theme: 'dark',
                        colors: [
                            { name: "primary", color: "#fed405" },
                            { name: "secondary", color: "#ffffff" }
                        ]
                    });

                    const width = containerRef.current.offsetWidth || 1200;
                    const height = containerRef.current.offsetHeight || 800;

                    Tebex.checkout.render(
                        containerRef.current,
                        width,
                        height,
                        false
                    ).then(() => {
                        setRendered(true);
                    }).catch(e => {
                        console.warn('[CheckoutDialog] Render failed:', e);
                        if (containerRef.current?.querySelector('iframe')) {
                            setRendered(true);
                        }
                    });
                } catch (e) {
                    console.error("[CheckoutDialog] SDK Error:", e);
                    initializingRef.current = null;
                }
            }
        }, 150);

        // Event Listeners
        const handlePaymentComplete = () => {
            successRef.current = true; // Mark as successful
            onOpenChange(false);
            if (onPaymentSuccess) {
                onPaymentSuccess();
            } else {
                // Fallback behavior
                toast.success('Payment Successful!', {
                    description: 'Thank you for your support. Refreshing...',
                    duration: 2000,
                });
                setTimeout(() => window.location.reload(), 2000);
            }
        };

        const handleClose = () => {
            // Tebex might emit CLOSE after PAYMENT_COMPLETE, or separate.
            // If we already marked success, do NOT reload here.
            // Let the success dialog (or onPaymentSuccess callback) handle the flow.
            if (successRef.current) {
                // console.log('[CheckoutDialog] Payment success recorded, skipping close reload.');
                return;
            }

            // Hard refresh to clear persistent Zoid listeners from global window
            // Only if we haven't succeeded
            window.location.reload();
        };

        if (Tebex && Tebex.checkout) {
            // @ts-ignore
            Tebex.checkout.on(Tebex.events.PAYMENT_COMPLETE, handlePaymentComplete);
            // @ts-ignore
            Tebex.checkout.on(Tebex.events.CLOSE, handleClose);
        }

        return () => {
            clearTimeout(timer);
            if (Tebex && Tebex.checkout) {
                try {
                    Tebex.checkout.destroy();
                } catch (e) { }
            }
        };
    }, [isOpen, basketIdent, onOpenChange, onPaymentSuccess]);

    if (!basketIdent) return null;

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-7xl w-[90vw] h-[80vh] p-0 overflow-hidden bg-zinc-950 border-white/10 shadow-2xl shadow-black/90">
                <div className="relative w-full h-full flex flex-col">
                    {/* Header */}
                    <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-zinc-950/50 backdrop-blur-xl z-20">
                        <DialogTitle className="text-sm font-mono text-zinc-400 uppercase tracking-widest flex items-center gap-2">
                            Secure Checkout
                        </DialogTitle>
                        {!rendered && (
                            <div className="flex items-center gap-2 text-xs text-primary animate-pulse">
                                <Loader2 className="w-3 h-3 animate-spin" />
                                <span>Initializing Payment...</span>
                            </div>
                        )}
                    </div>

                    {/* Container for Tebex Render */}
                    <div className="flex-1 relative bg-[#121212] overflow-hidden">
                        {/* Loading State */}
                        {!rendered && (
                            <div className="absolute inset-0 flex items-center justify-center z-10 bg-zinc-950">
                                <Loader2 className="w-8 h-8 text-primary animate-spin mb-4" />
                            </div>
                        )}

                        {/* Render Target */}
                        <div ref={containerRef} className="w-full h-full flex items-center justify-center" id="tebex-checkout-container" />
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
