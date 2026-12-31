"use client"

import { currencySymbol, siteConfig } from "@/lib/site-config"
import { useState, useTransition } from "react"
import { updateMonthlyGoalTarget } from "@/app/actions/tebex-actions"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { Loader2, Target } from "lucide-react"

interface MonthlyGoalConfigProps {
    initialTarget: number
}

export function MonthlyGoalConfig({ initialTarget }: MonthlyGoalConfigProps) {
    const [target, setTarget] = useState(initialTarget)
    const [isPending, startTransition] = useTransition()

    function handleUpdate() {
        startTransition(async () => {
            try {
                await updateMonthlyGoalTarget(target)
                toast.success("Monthly goal target updated")
            } catch (error) {
                toast.error("Failed to update goal target")
                console.error(error)
            }
        })
    }

    return (
        <Card className="border-white/10 bg-black/20">
            <CardHeader>
                <div className="flex items-center gap-2">
                    <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500">
                        <Target className="w-4 h-4" />
                    </div>
                    <div>
                        <CardTitle className="text-lg">Monthly Goal Target</CardTitle>
                        <CardDescription>Set the monthly community donation goal ({siteConfig.currency})</CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent>
                <div className="flex items-center gap-4">
                    <div className="relative flex-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{currencySymbol}</span>
                        <Input
                            type="number"
                            min="0"
                            value={target}
                            onChange={(e) => setTarget(Number(e.target.value))}
                            className="pl-7 bg-black/20 border-white/10"
                        />
                    </div>
                    <Button
                        onClick={handleUpdate}
                        disabled={isPending || target === initialTarget}
                        variant="secondary"
                    >
                        {isPending && <Loader2 className="mr-2 w-4 h-4 animate-spin" />}
                        Update Target
                    </Button>
                </div>
            </CardContent>
        </Card>
    )
}
