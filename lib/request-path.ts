/** Proxy passes the originally requested dashboard path through this header. */
export const REQUEST_PATH_HEADER = "x-maed-request-path";

/** Only same-origin absolute paths can be used as a post-sign-in destination. */
export function requestPathFromHeaders(
  headers: Headers,
  fallback: string,
): string {
  const value = headers.get(REQUEST_PATH_HEADER);
  if (!value || !value.startsWith("/") || value.startsWith("//")) {
    return fallback;
  }
  return value;
}
