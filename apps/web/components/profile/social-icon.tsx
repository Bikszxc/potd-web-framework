"use client"

import Image from "next/image"
import { useState } from "react"

interface SocialIconProps {
    platform: string
    className?: string
}

export function SocialIcon({ platform, className }: SocialIconProps) {
    const [error, setError] = useState(false)

    if (error) return null

    return (
        <Image
            src={`/icons/socials/${platform}.svg`}
            alt={platform}
            width={20}
            height={20}
            className={className}
            onError={() => setError(true)}
        />
    )
}
