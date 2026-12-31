export const STORE_STATUS_KEY = 'tebex_purchases_enabled';

export interface TebexCategory {
    id: number;
    name: string;
    slug: string;
    parent: number | null;
    description: string;
    packages: TebexPackage[];
    order: number;
    display_type: string;
}

export interface TebexPackage {
    id: number;
    name: string;
    description: string;
    image: string | null;
    price?: number; // kept for compatibility if needed
    total_price: number;
    base_price: number;
    sales_tax: number;
    currency: string;
    sale?: {
        active: boolean;
        discount: number;
    };
    category: {
        id: number;
        name: string;
    };
    order: number;
}

export interface TebexBasket {
    ident: string;
    expire: string;
    price: number;
    priceLimit?: number;
}

export interface TebexCheckoutResponse {
    links: {
        checkout: string;
    };
}

export interface TebexQueueItem {
    id?: number;
    username: string;
    command_type: string;
    command_data: string;
    processed: boolean;
    created_at?: string;
}


