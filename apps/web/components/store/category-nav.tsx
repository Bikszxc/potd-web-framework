'use client';

import { TebexCategory } from '@/types/tebex';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

interface CategoryNavProps {
    categories: TebexCategory[];
    selectedCategory: number | null;
    onSelect: (id: number) => void;
}

export function CategoryNav({ categories, selectedCategory, onSelect }: CategoryNavProps) {
    // Sort categories by order
    const sorted = [...categories].sort((a, b) => a.order - b.order);

    return (
        <nav className="flex items-center p-1 rounded-xl bg-card/40 border border-white/5 backdrop-blur-md mb-6 w-full max-w-full overflow-x-auto no-scrollbar">
            {sorted.map((cat) => {
                const isActive = selectedCategory === cat.id;
                return (
                    <button
                        key={cat.id}
                        onClick={() => onSelect(cat.id)}
                        className={cn(
                            "relative flex-1 min-w-max px-6 py-2 text-sm font-bold uppercase tracking-wider text-center transition-colors z-10",
                            isActive ? "text-white" : "text-zinc-500 hover:text-zinc-300"
                        )}
                    >
                        {isActive && (
                            <motion.div
                                layoutId="activeCategory"
                                className="absolute inset-0 bg-white/10 rounded-lg shadow-[0_0_10px_rgba(255,255,255,0.1)] border border-white/10"
                                transition={{ type: "spring", stiffness: 500, damping: 30 }}
                            />
                        )}
                        <span className="relative z-10">{cat.name}</span>
                    </button>
                );
            })}
        </nav>
    );
}
