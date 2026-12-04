import { isSafeReturnPath } from "@/lib/request-path";

/**
 * The one shape every mutation returns when its session is no longer valid.
 * Clients save their draft, then navigate to `redirectTo`; validation,
 * network, and server failures keep their normal error result.
 */
export type SessionExpiredResult = {
  ok: false;
  sessionExpired: true;
  error: string;
  redirectTo: string;
};

export function isSessionExpired(
  value: unknown,
): value is SessionExpiredResult {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  return (
    candidate.sessionExpired === true &&
    typeof candidate.redirectTo === "string" &&
    isSafeReturnPath(candidate.redirectTo)
  );
}
