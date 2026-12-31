// Usernames and item IDs become file names and fields in "|"-separated lines, so anything
// that could leave its folder or start a new field or line is refused.

export function isSafeName(value) {
  return typeof value === 'string'
    && value.length > 0
    && value.length <= 128
    && value.trim() === value
    && !value.startsWith('.')
    && !value.includes('..')
    && !/[/\\|:]/.test(value)
    && !hasControlCharacter(value);
}

// The DATA part of an inbox line. It may hold commas and spaces, but not a separator.
export function isSafeData(value) {
  return typeof value === 'string' && value.length > 0 && !value.includes('|') && !hasControlCharacter(value);
}

function hasControlCharacter(value) {
  return /[\u0000-\u001f\u007f]/.test(value);
}
