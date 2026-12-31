'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { Trophy, Star, X } from 'lucide-react';
import { GamerButton } from '@/components/ui/gamer-ui';

interface MilestoneCelebrationProps {
    isOpen: boolean;
    onClose: () => void;
    levelName: string;
    levelImage?: string;
}

export function MilestoneCelebration({ isOpen, onClose, levelName, levelImage }: MilestoneCelebrationProps) {
    useEffect(() => {
        if (isOpen) {
            // Play Confetti
            const duration = 3000;
            const end = Date.now() + duration;

            const frame = () => {
                confetti({
                    particleCount: 3,
                    angle: 60,
                    spread: 55,
                    origin: { x: 0 },
                    colors: ['#ffffff', '#fbbf24', '#f59e0b']
                });
                confetti({
                    particleCount: 3,
                    angle: 120,
                    spread: 55,
                    origin: { x: 1 },
                    colors: ['#ffffff', '#fbbf24', '#f59e0b']
                });

                if (Date.now() < end) {
                    requestAnimationFrame(frame);
                }
            };

            frame();

            // Big Burst
            confetti({
                particleCount: 150,
                spread: 100,
                origin: { y: 0.6 },
                zIndex: 9999
            });
        }
    }, [isOpen]);

    return (
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="absolute rounded-xl overflow-hidden inset-0 bg-black/80 backdrop-blur-sm"
                        onClick={onClose}
                    />

                    {/* Modal */}
                    <motion.div
                        initial={{ scale: 0.5, opacity: 0, y: 50 }}
                        animate={{ scale: 1, opacity: 1, y: 0 }}
                        exit={{ scale: 0.5, opacity: 0, y: 50 }}
                        transition={{ type: 'spring', damping: 20, stiffness: 300 }}
                        className="relative w-full max-w-md bg-zinc-950 border border-amber-500/50 rounded-2xl shadow-2xl shadow-amber-500/20 overflow-hidden"
                    >
                        {/* Glow Effect */}
                        <div className="absolute inset-0 bg-gradient-to-br from-amber-500/20 via-transparent to-transparent pointer-events-none" />

                        {/* Content */}
                        <div className="relative z-10 p-8 flex flex-col items-center text-center space-y-6">

                            {/* Icon / Image */}
                            <div className="relative">
                                <div className="absolute inset-0 bg-amber-500/30 blur-3xl rounded-full" />
                                {levelImage ? (
                                    <img
                                        src={levelImage}
                                        alt={levelName}
                                        className="relative w-32 h-32 object-contain drop-shadow-2xl"
                                    />
                                ) : (
                                    <div className="relative w-24 h-24 rounded-full bg-amber-500/20 border-2 border-amber-500 flex items-center justify-center">
                                        <Trophy className="w-12 h-12 text-amber-400" />
                                    </div>
                                )}
                            </div>

                            <div className="space-y-2">
                                <motion.div
                                    initial={{ y: 20, opacity: 0 }}
                                    animate={{ y: 0, opacity: 1 }}
                                    transition={{ delay: 0.2 }}
                                    className="inline-block px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/50 text-amber-400 text-xs font-bold uppercase tracking-widest"
                                >
                                    Milestone Unlocked
                                </motion.div>
                                <motion.h2
                                    initial={{ y: 20, opacity: 0 }}
                                    animate={{ y: 0, opacity: 1 }}
                                    transition={{ delay: 0.3 }}
                                    className="text-3xl font-black font-display text-white uppercase tracking-tight drop-shadow-glow"
                                >
                                    {levelName}
                                </motion.h2>
                                <motion.p
                                    initial={{ y: 20, opacity: 0 }}
                                    animate={{ y: 0, opacity: 1 }}
                                    transition={{ delay: 0.4 }}
                                    className="text-zinc-400 text-sm max-w-[250px] mx-auto"
                                >
                                    Congratulations! Your rewards have been added to your queue.
                                </motion.p>
                            </div>

                            <motion.div
                                initial={{ y: 20, opacity: 0 }}
                                animate={{ y: 0, opacity: 1 }}
                                transition={{ delay: 0.5 }}
                                className="w-full"
                            >
                                <GamerButton
                                    onClick={onClose}
                                    className="w-full shadow-lg shadow-amber-500/20"
                                    variant="primary"
                                >
                                    Awesome!
                                </GamerButton>
                            </motion.div>
                        </div>

                        {/* Close Button */}
                        <button
                            onClick={onClose}
                            className="absolute top-4 right-4 text-zinc-500 hover:text-white transition-colors"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
