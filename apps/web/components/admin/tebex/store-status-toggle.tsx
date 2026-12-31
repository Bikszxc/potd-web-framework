'use client';

import { useState } from 'react';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { updateTebexStoreStatus } from '@/app/actions/tebex-actions';
import { toast } from 'sonner';
import { Loader2, ShoppingCart, ShieldAlert } from 'lucide-react';

interface StoreStatusToggleProps {
    initialEnabled: boolean;
}

export function StoreStatusToggle({ initialEnabled }: StoreStatusToggleProps) {
    const [enabled, setEnabled] = useState(initialEnabled);
    const [loading, setLoading] = useState(false);

    const handleToggle = async (checked: boolean) => {
        setLoading(true);
        try {
            await updateTebexStoreStatus(checked);
            setEnabled(checked);
            toast.success(checked ? 'Store purchases enabled' : 'Store purchases disabled for maintenance');
        } catch (error: any) {
            toast.error(error.message || 'Failed to update store status');
            // Revert on error
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10 backdrop-blur-sm">
            <div className="flex items-center gap-4">
                <div className={`p-2 rounded-lg ${enabled ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'}`}>
                    {enabled ? <ShoppingCart className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
                </div>
                <div>
                    <h4 className="font-bold text-white">Store Purchases</h4>
                    <p className="text-xs text-zinc-400">
                        {enabled
                            ? 'Users can currently browse and purchase packages.'
                            : 'Purchasing is disabled. Users will see a maintenance banner.'}
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-3">
                {loading && <Loader2 className="w-4 h-4 animate-spin text-zinc-500" />}
                <Switch
                    checked={enabled}
                    onCheckedChange={handleToggle}
                    disabled={loading}
                />
            </div>
        </div>
    );
}
