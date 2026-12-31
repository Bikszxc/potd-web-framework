import { createClient } from '@/utils/supabase/server';
import { NextResponse } from 'next/server';
import { siteConfig } from '@/lib/site-config';

export async function POST(request: Request) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Purchases are delivered to the linked in-game account
    const { data: profile } = await supabase
        .from('profiles')
        .select('pz_username')
        .eq('id', user.id)
        .single();

    const tebexUsername = profile?.pz_username;

    if (!tebexUsername) {
        return NextResponse.json({ error: 'Link your in-game account before buying' }, { status: 400 });
    }

    const { packageId } = await request.json();
    const publicToken = process.env.TEBEX_PUBLIC_TOKEN;

    if (!publicToken) {
        return NextResponse.json({ error: 'The store is not set up' }, { status: 503 });
    }

    const secretKey = process.env.TEBEX_SECRET_KEY;
    const origin = siteConfig.url;

    // Get client IP for regional pricing
    const forwardedFor = request.headers.get('x-forwarded-for');
    const cfIp = request.headers.get('cf-connecting-ip');
    const realIp = request.headers.get('x-real-ip');
    const clientIp = cfIp || realIp || (forwardedFor ? forwardedFor.split(',')[0] : '127.0.0.1');

    // Prepare Auth Header
    const authHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
    };

    if (secretKey) {
        const auth = Buffer.from(`${publicToken}:${secretKey}`).toString('base64');
        authHeaders['Authorization'] = `Basic ${auth}`;
    }

    try {
        // 1. Create a Basket
        const basketRes = await fetch(`https://headless.tebex.io/api/accounts/${publicToken}/baskets`, {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify({
                complete_url: `${origin}/store?success=true`,
                cancel_url: `${origin}/store?cancelled=true`,
                ipAddress: clientIp, // Used for package listings
                ip: clientIp,        // Used by some headless endpoints
                ip_address: clientIp.includes(':') ? undefined : clientIp, // Explicitly mentioned in recent docs, IPv4 only
                custom: {
                    username: tebexUsername
                }
            }),
        });

        if (!basketRes.ok) {
            const err = await basketRes.text();
            console.error('[TEBEX CHECKOUT ERROR] Basket Creation Failed:', basketRes.status, basketRes.statusText);
            console.error('[TEBEX CHECKOUT ERROR] Response Body:', err);
            throw new Error(`Failed to create basket: ${basketRes.status}`);
        }

        const basket = await basketRes.json();
        const basketIdent = basket.data.ident;

        // 2. Add Package to Basket
        const pkgRes = await fetch(`https://headless.tebex.io/api/baskets/${basketIdent}/packages`, {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify({
                package_id: packageId,
                quantity: 1,
            }),
        });

        if (!pkgRes.ok) {
            const err = await pkgRes.text();
            console.error('[TEBEX CHECKOUT ERROR] Add Package Failed:', pkgRes.status, pkgRes.statusText);
            console.error('[TEBEX CHECKOUT ERROR] Response Body:', err);
            throw new Error(`Failed to add package to basket: ${pkgRes.status}`);
        }

        // 3. Get Checkout URL
        const updatedBasket = await pkgRes.json();
        const checkoutUrl = updatedBasket.data?.links?.checkout;

        if (!checkoutUrl) {
            console.error('[TEBEX CHECKOUT ERROR] No checkout URL found:', JSON.stringify(updatedBasket));
            throw new Error('No checkout URL received from Tebex');
        }

        return NextResponse.json({ checkoutUrl, basketIdent });

    } catch (error) {
        console.error('Error in Tebex checkout flow:', error);
        return NextResponse.json({ error: 'Checkout failed' }, { status: 500 });
    }
}
