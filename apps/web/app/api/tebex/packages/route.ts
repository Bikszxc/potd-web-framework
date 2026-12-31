import { NextResponse } from 'next/server';

export async function GET() {
    const publicToken = process.env.TEBEX_PUBLIC_TOKEN;

    if (!publicToken) {
        return NextResponse.json({ error: 'The store is not set up' }, { status: 503 });
    }

    try {
        // Fetch all categories including packages via Headless API
        const res = await fetch(`https://headless.tebex.io/api/accounts/${publicToken}/categories?includePackages=1`);

        if (!res.ok) {
            throw new Error(`Tebex API error: ${res.statusText}`);
        }

        const json = await res.json();
        return NextResponse.json(json.data || []);
    } catch (error) {
        console.error('Error fetching Tebex packages:', error);
        return NextResponse.json({ error: 'Failed to fetch packages' }, { status: 500 });
    }
}
