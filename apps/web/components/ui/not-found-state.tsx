import { GamerCard } from "@/components/ui/gamer-ui"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { AlertTriangle, Ghost, ArrowLeft } from "lucide-react"

interface NotFoundStateProps {
    title?: string
    message?: string
    identifier?: string
    errorCode?: string
}

export function NotFoundState({
    title = "Access Denied",
    message = "Transmission Lost. The requested data does not exist in our sector.",
    identifier,
    errorCode = "ERR_CODE: DATA_NOT_FOUND_SEC_04"
}: NotFoundStateProps) {
    return (
        <div className="relative min-h-[500px] flex items-center justify-center px-4 overflow-hidden rounded-3xl">
            {/* Aesthetic Background Pattern */}
            <GamerCard className="max-w-md w-full p-8 text-center bg-[#09090b]/80 backdrop-blur-xl border-white/10 shadow-2xl relative z-10 overflow-hidden">
                {/* Decorative Corner */}
                <div className="absolute top-0 right-0 p-3 opacity-20">
                    <AlertTriangle className="h-16 w-16 text-primary rotate-12" />
                </div>

                <div className="relative z-10">
                    <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/10 border border-primary/20 mb-6 group">
                        <Ghost className="h-10 w-10 text-primary group-hover:scale-110 transition-transform duration-500" />
                    </div>

                    <h1 className="text-3xl font-black text-white mb-2 tracking-tighter uppercase italic">
                        {title.split(' ')[0]} <span className="text-primary">{title.split(' ').slice(1).join(' ')}</span>
                    </h1>

                    <div className="h-px w-full bg-gradient-to-r from-transparent via-white/10 to-transparent my-4" />

                    <p className="text-zinc-400 font-mono text-sm leading-relaxed mb-8">
                        {message}
                        {identifier && (
                            <> Identification: <span className="text-zinc-200 font-bold underline underline-offset-4 decoration-primary/50">{identifier}</span></>
                        )}
                    </p>

                    <Button asChild className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold tracking-widest uppercase py-6 rounded-xl group relative overflow-hidden transition-all hover:scale-[1.02]">
                        <Link href="/">
                            <div className="absolute inset-0 bg-white/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000 skew-x-12" />
                            <ArrowLeft className="mr-2 h-4 w-4" />
                            Return to Surface
                        </Link>
                    </Button>
                </div>

                {/* Bottom subtle detail */}
                <div className="mt-8 pt-6 border-t border-white/5">
                    <p className="text-[10px] text-zinc-600 font-mono tracking-widest uppercase">
                        {errorCode}
                    </p>
                </div>
            </GamerCard>
        </div>
    )
}
