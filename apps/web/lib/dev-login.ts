/**
 * /dev-login signs in as any user without a password. It needs both the development server and an
 * explicit opt-in, so a production build can never expose it.
 */
export function isDevLoginEnabled(): boolean {
    return process.env.NODE_ENV === 'development' && process.env.ENABLE_DEV_LOGIN === 'true'
}
