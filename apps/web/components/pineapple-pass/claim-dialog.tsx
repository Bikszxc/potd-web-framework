import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Check, AlertCircle, AlertTriangle } from "lucide-react";
import { SquareRewardBox } from "./square-reward-box";
import { motion, AnimatePresence } from "framer-motion";

interface ClaimDialogProps {
    isOpen: boolean;
    onOpenChange: (open: boolean) => void;
    status: "PROCESSING" | "SUCCESS" | "ERROR" | "WARNING_INVENTORY_FULL";
    message: string;
    reward: any;
    icon?: React.ReactNode;
    renderIcon?: (onLoad: () => void) => React.ReactNode;
    onForceClaim: () => void;
    onClose: () => void;
}

export function ClaimDialog({ isOpen, onOpenChange, status, message, reward, icon, renderIcon, onForceClaim, onClose }: ClaimDialogProps) {
    if (!reward) return null;

    const itemName = reward.pz_item?.display_name || reward.reward_data?.item_id || reward.reward_type;
    const isPremium = reward.track_type === 'PREMIUM';

    return (
        <Dialog open={isOpen} onOpenChange={onOpenChange}>
            <DialogContent
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
                className="sm:w-[420px] h-[600px] bg-slate-950 border-white/10 text-white overflow-hidden p-0 shadow-2xl font-sans [&>button]:hidden flex flex-col"
            >
                {/* Visual Header / Glow */}
                <div className="relative h-24 w-full flex items-center justify-center overflow-hidden p-6 border-b border-white/5 bg-slate-900/50">
                    <div className="absolute inset-0 pointer-events-none opacity-40">
                        {status === "PROCESSING" && <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] bg-blue-500 rounded-full blur-[100px] animate-pulse" />}
                        {status === "SUCCESS" && <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[450px] h-[450px] bg-emerald-500 rounded-full blur-[120px]" />}
                        {status === "ERROR" && <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] bg-rose-600 rounded-full blur-[100px]" />}
                        {status === "WARNING_INVENTORY_FULL" && <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] bg-amber-500 rounded-full blur-[100px]" />}
                    </div>

                    <DialogTitle className="text-xl font-black tracking-widest uppercase z-10 flex flex-col items-center">
                        {status === "PROCESSING" && <span className="text-blue-400 flex items-center gap-2"><Loader2 className="w-5 h-5 animate-spin" /> Processing Claim</span>}
                        {status === "SUCCESS" && <span className="text-emerald-400 drop-shadow-[0_0_15px_rgba(16,185,129,0.8)] flex items-center gap-2"><Check className="w-6 h-6" /> Reward Claimed</span>}
                        {status === "ERROR" && <span className="text-rose-400 drop-shadow-[0_0_15px_rgba(225,29,72,0.8)] flex items-center gap-2"><AlertCircle className="w-6 h-6 inline-block mr-2" /> Claim Failed</span>}
                        {status === "WARNING_INVENTORY_FULL" && <span className="text-amber-400 drop-shadow-[0_0_15px_rgba(245,158,11,0.8)] flex items-center gap-2"><AlertTriangle className="w-6 h-6" /> Inventory Full Warning</span>}
                    </DialogTitle>
                </div>

                <div className="px-6 py-6 flex flex-col items-center flex-1 relative z-10 bg-gradient-to-b from-slate-950 to-slate-900 justify-between">

                    <div className="h-[60px] flex items-center justify-center w-full overflow-visible mb-6">
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={message}
                                initial={{ y: 20, opacity: 0 }}
                                animate={{ y: 0, opacity: 1 }}
                                exit={{ y: -20, opacity: 0 }}
                                transition={{ duration: 0.3 }}
                                className="w-full"
                            >
                                <DialogDescription className={`text-center font-bold text-base md:text-lg leading-relaxed ${status === "ERROR" ? "text-rose-300" : status === "WARNING_INVENTORY_FULL" ? "text-amber-200" : "text-slate-200"}`}>
                                    {message}
                                </DialogDescription>
                            </motion.div>
                        </AnimatePresence>
                    </div>

                    {/* Reward Item Focus */}
                    {(status === "PROCESSING" || status === "SUCCESS" || status === "WARNING_INVENTORY_FULL") && (
                        <div className="flex flex-col items-center justify-center w-full max-w-sm rounded-[1.5rem] bg-white/5 border border-white/10 p-5 shadow-inner relative overflow-hidden group my-auto">
                            {/* Subtle background flair based on track */}
                            <div className={`absolute -right-8 -bottom-8 w-32 h-32 rounded-full blur-3xl opacity-20 ${isPremium ? 'bg-yellow-500' : 'bg-blue-500'} transition-all duration-700 group-hover:scale-150`}></div>

                            <div className="w-20 h-20 relative mb-4 z-10 filter drop-shadow-xl transform transition-transform hover:scale-110 duration-300">
                                <SquareRewardBox
                                    reward={reward}
                                    isUnlocked={true}
                                    isClaimed={status === "SUCCESS"}
                                    isClaiming={status === "PROCESSING" || status === "WARNING_INVENTORY_FULL"}
                                    icon={icon}
                                    renderIcon={renderIcon}
                                    track={reward.track_type}
                                    isPremiumLocked={false}
                                    hideDecorations={true}
                                />
                            </div>

                            <div className="text-center z-10 opacity-90 transition-opacity hover:opacity-100 flex flex-col items-center gap-1 w-full">
                                <h4 className="text-lg font-black text-white leading-tight uppercase tracking-wide drop-shadow-md">
                                    {itemName}
                                </h4>

                                <div className="flex flex-wrap justify-center items-center gap-1.5 mt-1">
                                    <span className="text-blue-400 font-bold uppercase tracking-widest text-[9px] bg-blue-950/40 px-2 py-0.5 rounded border border-blue-900/50 shadow-inner">
                                        {reward.reward_category === "IN_GAME" ? reward.reward_type : "Cosmetic"}
                                    </span>
                                    {reward.reward_type === "WEAPON" && reward.wm_detail && (
                                        <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded border ${reward.wm_detail.rarity === 'legendary' ? 'text-orange-500 border-orange-500/50 bg-orange-950/30' :
                                            reward.wm_detail.rarity === 'insane' ? 'text-red-500 border-red-500/50 bg-red-950/30' :
                                                reward.wm_detail.rarity === 'epic' ? 'text-purple-500 border-purple-500/50 bg-purple-950/30' :
                                                    reward.wm_detail.rarity === 'rare' ? 'text-blue-500 border-blue-500/50 bg-blue-950/30' :
                                                        'text-slate-400 border-slate-700 bg-slate-800'
                                            }`}>
                                            {reward.wm_detail.rarity}
                                        </span>
                                    )}
                                </div>

                                {(reward.reward_data?.count > 1 || reward.reward_type === 'MONEY') && (
                                    <p className="text-xs mt-2 font-black uppercase tracking-widest text-slate-400 drop-shadow-sm">
                                        {reward.reward_data.count > 1 && `Quantity: ${reward.reward_data.count}x`}
                                        {reward.reward_type === 'MONEY' && `Amount: $${reward.reward_data.amount}`}
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Action Buttons */}
                    <div className="w-full mt-4 z-20 shrink-0">
                        {status === "SUCCESS" && (
                            <Button onClick={onClose} className="w-full h-12 text-base font-black uppercase tracking-widest bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl shadow-[0_0_20px_rgba(16,185,129,0.2)] transition-colors hover:shadow-[0_0_30px_rgba(16,185,129,0.4)]">
                                Awesome
                            </Button>
                        )}
                        {status === "ERROR" && (
                            <Button onClick={onClose} variant="destructive" className="w-full h-12 text-base font-black uppercase tracking-widest rounded-xl shadow-[0_0_20px_rgba(225,29,72,0.4)] hover:shadow-[0_0_30px_rgba(225,29,72,0.6)] transition-all">
                                Dismiss
                            </Button>
                        )}
                        {status === "WARNING_INVENTORY_FULL" && (
                            <div className="w-full flex gap-3">
                                <Button onClick={onClose} variant="outline" className="flex-1 h-12 text-sm font-bold border-slate-700 bg-slate-800/50 text-slate-300 hover:bg-slate-700 hover:text-white rounded-xl">
                                    Cancel
                                </Button>
                                <Button onClick={onForceClaim} className="flex-1 h-12 text-sm font-black tracking-wide uppercase bg-amber-600 hover:bg-amber-500 text-white shadow-[0_0_20px_rgba(217,119,6,0.3)] rounded-xl transition-colors hover:shadow-[0_0_30px_rgba(217,119,6,0.5)]">
                                    Proceed Anyway
                                </Button>
                            </div>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}
