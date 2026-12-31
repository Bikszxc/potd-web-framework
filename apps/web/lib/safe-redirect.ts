/**
 * Returns `next` when it is a path on this site, and "/" for anything else. Browsers treat
 * "//host" and "/\host" as another site, so those are refused too.
 */
export function safeRedirectPath(next: string | null): string {
    if (!next || !next.startsWith('/') || /^\/[/\\]/.test(next) || /[\u0000-\u001f]/.test(next)) return '/'
    return next
}
