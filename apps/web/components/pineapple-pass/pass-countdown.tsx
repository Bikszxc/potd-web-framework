"use client";

import { useState, useEffect } from "react";
import { Clock } from "lucide-react";

interface PassCountdownProps {
    endDate: string | Date | null;
}

export function PassCountdown({ endDate }: PassCountdownProps) {
    const [timeLeft, setTimeLeft] = useState<{
        days: number;
        hours: number;
        minutes: number;
    } | null>(null);

    const [isEnded, setIsEnded] = useState(false);

    useEffect(() => {
        if (!endDate) {
            setIsEnded(true);
            return;
        }

        const end = new Date(endDate).getTime();

        const calculateTimeLeft = () => {
            const now = new Date().getTime();
            const difference = end - now;

            if (difference <= 0) {
                setIsEnded(true);
                setTimeLeft(null);
                return;
            }

            const days = Math.floor(difference / (1000 * 60 * 60 * 24));
            const hours = Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60));

            setTimeLeft({ days, hours, minutes });
        };

        calculateTimeLeft();
        const timer = setInterval(calculateTimeLeft, 60000); // Update every minute

        return () => clearInterval(timer);
    }, [endDate]);

    if (isEnded || !endDate) {
        return (
            <div className="flex flex-col items-center justify-center p-3 rounded-xl bg-red-950/20 border border-red-500/20">
                <div className="flex items-center gap-2 mb-1">
                    <Clock className="w-4 h-4 text-red-500" />
                    <span className="text-xs font-black uppercase text-red-400 tracking-widest">Status</span>
                </div>
                <div className="text-lg font-black text-red-500 uppercase tracking-wider">Pass Ended</div>
            </div>
        );
    }

    if (!timeLeft) {
        // Initial render skeleton
        return (
            <div className="flex justify-center p-3 rounded-xl bg-zinc-900/30 border border-white/5 animate-pulse min-w-[140px] h-[70px]">
            </div>
        );
    }

    return (
        <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-zinc-900/40 border border-white/5 h-full">
            <div className="flex items-center gap-1.5 mb-2">
                <Clock className="w-3.5 h-3.5 text-yellow-500" />
                <span className="text-[10px] font-bold uppercase text-zinc-400 tracking-widest">Time Remaining</span>
            </div>

            <div className="flex items-baseline gap-3">
                <div className="flex flex-col items-center">
                    <span className="text-2xl font-black text-white leading-none">{timeLeft.days}</span>
                    <span className="text-[9px] uppercase font-bold text-zinc-500 tracking-wider mt-1">Days</span>
                </div>
                <span className="text-zinc-600 font-bold self-start mt-1">:</span>
                <div className="flex flex-col items-center">
                    <span className="text-2xl font-black text-zinc-200 leading-none">{timeLeft.hours.toString().padStart(2, '0')}</span>
                    <span className="text-[9px] uppercase font-bold text-zinc-500 tracking-wider mt-1">Hrs</span>
                </div>
                <span className="text-zinc-600 font-bold self-start mt-1">:</span>
                <div className="flex flex-col items-center">
                    <span className="text-2xl font-black text-zinc-300 leading-none">{timeLeft.minutes.toString().padStart(2, '0')}</span>
                    <span className="text-[9px] uppercase font-bold text-zinc-500 tracking-wider mt-1">Min</span>
                </div>
            </div>
        </div>
    );
}
