"use server"

import { createAdminClient } from "@/utils/supabase/admin";
import { requireAdmin } from "@/lib/admin";
import { WorkshopTrack, SteamWorkshopDetails } from "@/types/workshop";
import { revalidatePath } from "next/cache";

const STEAM_API_KEY = process.env.STEAM_API_KEY;
// Discord channel that a workshop update bot should post to. The bot is not part of this repository.
const WORKSHOP_CHANNEL_ID = process.env.WORKSHOP_UPDATES_CHANNEL_ID || '';

export async function getWorkshopTracks() {
    await requireAdmin();
    const supabase = createAdminClient();
    const { data, error } = await supabase
        .from('workshop_tracks')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error fetching workshop tracks:', error);
        return [];
    }
    return data as WorkshopTrack[];
}

async function fetchSteamModDetails(fileIds: string[]): Promise<SteamWorkshopDetails[]> {
    if (!STEAM_API_KEY) {
        throw new Error("STEAM_API_KEY is not configured");
    }

    const formData = new URLSearchParams();
    formData.append('key', STEAM_API_KEY);
    formData.append('itemcount', fileIds.length.toString());
    fileIds.forEach((id, index) => {
        formData.append(`publishedfileids[${index}]`, id);
    });

    const response = await fetch('https://api.steampowered.com/ISteamRemoteStorage/GetPublishedFileDetails/v1/', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData.toString(),
    });

    if (!response.ok) {
        throw new Error(`Steam API error: ${response.statusText}`);
    }

    const json = await response.json();
    return json.response.publishedfiledetails || [];
}

export async function addWorkshopTracks(input: string) {
    await requireAdmin();
    const supabase = createAdminClient();

    // Split by semicolon and clean up
    const modIds = input.split(';')
        .map(id => id.trim())
        .filter(id => id.length > 0);

    if (modIds.length === 0) {
        return { success: false, error: "No valid Mod IDs provided" };
    }

    try {
        const details = await fetchSteamModDetails(modIds);

        const inserts = details.map(detail => ({
            mod_id: detail.publishedfileid,
            mod_name: detail.title || "Unknown Mod",
            mod_image: detail.preview_url || null,
            last_updated: detail.time_updated || 0,
            channel_id: WORKSHOP_CHANNEL_ID,
        }));

        if (inserts.length === 0) {
            return { success: false, error: "Cloud not fetch mod details from Steam" };
        }

        const { error } = await supabase
            .from('workshop_tracks')
            .upsert(inserts, { onConflict: 'mod_id' });

        if (error) throw error;

        revalidatePath('/admin/system');
        return { success: true, count: inserts.length };
    } catch (error: any) {
        console.error('Error adding workshop tracks:', error);
        return { success: false, error: error.message || "Failed to add workshop tracks" };
    }
}

export async function deleteWorkshopTrack(id: string) {
    await requireAdmin();
    const supabase = createAdminClient();
    const { error } = await supabase
        .from('workshop_tracks')
        .delete()
        .eq('id', id);

    if (error) {
        console.error('Error deleting workshop track:', error);
        return { success: false, error: error.message };
    }

    revalidatePath('/admin/system');
    return { success: true };
}
