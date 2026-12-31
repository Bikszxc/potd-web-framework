import { Card, CardContent } from "@/components/ui/card"
import { ShoppingBag } from "lucide-react"

export function ProfileListings() {
    return (
        <Card className="bg-card/50 border-border/60 min-h-[400px] flex flex-col items-center justify-center text-center p-8">
            <div className="h-16 w-16 bg-secondary/30 rounded-full flex items-center justify-center mb-4">
                <ShoppingBag className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Marketplace Listings</h3>
            <p className="text-muted-foreground max-w-sm mx-auto">
                This survivor hasn't listed any items for sale yet. Check back later for trades!
            </p>
        </Card>
    )
}
