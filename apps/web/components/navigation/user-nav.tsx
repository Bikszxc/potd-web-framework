"use client"


import { Button } from "@/components/ui/button"
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { LogOut, Settings, User as UserIcon } from "lucide-react"
import { createClient } from "@/utils/supabase/client"
import { useRouter } from "next/navigation"
import { cn } from "@/lib/utils"

import { ProfileAvatar } from "@/components/profile/profile-avatar"

interface UserNavProps {
    user: {
        username: string
        pz_username?: string
        full_name?: string
        avatar_url?: string
        email?: string
        characterName?: string | null
        equipped_border?: any // Type should ideally be MarketplaceItem
    } | null
    aestheticMode?: boolean
}

export function UserNav({ user, aestheticMode = false }: UserNavProps) {
    const router = useRouter()
    const supabase = createClient()

    const handleSignOut = async () => {
        await supabase.auth.signOut()
        router.refresh()
    }

    if (!user) {
        return (
            <div className={aestheticMode ? "p-0" : "p-4 border-t border-border/40"}>
                <Button variant={aestheticMode ? "secondary" : "default"} className="w-full" onClick={() => router.push("/login")}>
                    Login
                </Button>
            </div>
        )
    }

    const displayName = user.characterName?.trim() || user.username

    return (
        <div className={aestheticMode ? "p-1" : "p-4 border-t border-border/40"}>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        variant="ghost"
                        className={cn(
                            "relative w-full h-auto flex items-center justify-start gap-3 overflow-hidden text-left transition-all",
                            aestheticMode ? "p-2 hover:bg-transparent" : "p-2 hover:bg-secondary/50 rounded-xl"
                        )}
                    >
                        <ProfileAvatar
                            src={user.avatar_url}
                            border={user.equipped_border}
                            fallback={user.username?.slice(0, 2).toUpperCase()}
                            className={cn("transition-transform", aestheticMode ? "h-9 w-9" : "h-10 w-10")}
                        />
                        <div className="flex flex-col truncate">
                            <span className={cn("font-semibold text-sm truncate", aestheticMode ? "text-foreground" : "")}>{displayName}</span>
                            <span className="text-xs text-muted-foreground truncate">@{user.pz_username || user.username}</span>
                        </div>
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                    <DropdownMenuLabel className="font-normal">
                        <div className="flex flex-col space-y-1">
                            <p className="text-sm font-medium leading-none">@{user.pz_username || user.username}</p>
                            <p className="text-xs leading-none text-muted-foreground">
                                {user.email}
                            </p>
                        </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                        <DropdownMenuItem onClick={() => router.push(`/${user.pz_username || user.username}`)}>
                            <UserIcon className="mr-2 h-4 w-4" />
                            <span>Profile</span>
                        </DropdownMenuItem>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleSignOut} className="text-red-500 focus:text-red-500">
                        <LogOut className="mr-2 h-4 w-4" />
                        <span>Log out</span>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
        </div>
    )
}
