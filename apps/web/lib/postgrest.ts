/** Escapes the wildcards of LIKE and ILIKE, so that user input only matches itself. */
export function escapeLike(value: string): string {
    return value.replace(/[\\%_]/g, '\\$&')
}

/**
 * Quotes a value for use inside `.or()` or `.in.()` filter strings. Without this, a comma or a
 * bracket typed by a user could add filters of their own.
 */
export function quoteFilterValue(value: string): string {
    return `"${value.replace(/[\\"]/g, '\\$&')}"`
}
