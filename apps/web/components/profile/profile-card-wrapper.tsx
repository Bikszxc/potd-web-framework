"use client"

import { motion } from "framer-motion"

export function ProfileCardWrapper({ children, delay = 0, className }: { children: React.ReactNode, delay?: number, className?: string }) {
    return (
        <motion.div
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.6 + delay * 0.1, duration: 0.5 }}
            className={className}
        >
            {children}
        </motion.div>
    )
}
