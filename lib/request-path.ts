/** Proxy passes the originally requested dashboard path through this header. */
export const REQUEST_PATH_HEADER = "x-maed-request-path";

/**
 * A post-sign-in return path must be an application-relative, same-origin URL.
 * Rejects absolute URLs (`https://evil.com`), protocol-relative URLs
 * (`//evil.com`), script/data schemes, and any path that does not begin with a
 * single leading slash. Returns false so callers fall back to a trusted route.
 */
export function isSafeReturnPath(value: string): boolean {
  if (!value || value.startsWith("//")) return false;
  if (!value.startsWith("/")) return false;
  // Reject control characters and backslashes that some clients treat as path
  // separators or scheme introducers.
  return !/[\u0000-\u001f\\]/.test(value);
}

/** Only same-origin absolute paths can be used as a post-sign-in destination. */
export function requestPathFromHeaders(
  headers: Headers,
  fallback: string,
): string {
  const value = headers.get(REQUEST_PATH_HEADER);
  if (!value || !isSafeReturnPath(value)) {
    return fallback;
  }
  return value;
}
