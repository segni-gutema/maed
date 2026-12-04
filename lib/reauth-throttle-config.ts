/**
 * Password re-authentication throttling limits. Kept dependency-free so tests
 * and UI can import the numbers without pulling in the database module.
 */
export const PASSWORD_REAUTH_MAX_FAILURES = 5;
export const PASSWORD_REAUTH_WINDOW_MS = 15 * 60 * 1000;
