'use server'

import { createClient } from "@/utils/supabase/server"
import { createAdminClient } from "@/utils/supabase/admin"
import { isDevLoginEnabled } from "@/lib/dev-login"
import { redirect } from "next/navigation"

/** Signs in as any existing user. Only for local development, see lib/dev-login.ts. */
export async function signInDev(formData: FormData) {
    if (!isDevLoginEnabled()) {
        throw new Error('Dev login is disabled')
    }

    const email = formData.get('email') as string
    if (!email) {
        throw new Error('Email is required')
    }

    // The service role can create a sign-in link without sending an email.
    const { data, error } = await createAdminClient().auth.admin.generateLink({ type: 'magiclink', email })
    if (error) {
        throw new Error(`Failed to generate login link: ${error.message}`)
    }

    // Using the link here stores the session in this browser's cookies.
    const supabase = await createClient()
    const { error: verifyError } = await supabase.auth.verifyOtp({
        token_hash: data.properties.hashed_token,
        type: 'email',
    })
    if (verifyError) {
        throw new Error(`Failed to verify login: ${verifyError.message}`)
    }

    redirect('/')
}
