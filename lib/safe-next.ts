import { isSafeReturnPath } from "@/lib/request-path";

/** Only same-origin absolute paths are accepted as post-sign-in destinations. */
export function safeNext(value: string | string[] | undefined): string | undefined {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!candidate || !isSafeReturnPath(candidate)) return undefined;
  return candidate;
}
