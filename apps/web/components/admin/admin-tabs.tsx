'use client';

import { Tabs } from "@/components/ui/tabs";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

interface AdminTabsProps {
    children: React.ReactNode;
    defaultTab?: string;
}

export function AdminTabs({ children, defaultTab = "config" }: AdminTabsProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const currentTab = searchParams.get('tab') || defaultTab;

    const onTabChange = useCallback((val: string) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('tab', val);
        router.push(`?${params.toString()}`);
    }, [searchParams, router]);

    return (
        <Tabs value={currentTab} onValueChange={onTabChange} className="space-y-4">
            {children}
        </Tabs>
    );
}
