export interface TebexMapping {
    id: number;
    package_id: number;
    package_name: string | null;
    command_type: string;
    command_data: string;
    rank_color?: string;
    custom_price?: number;
    perks_list?: string[];
    created_at?: string;
}
