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
  return Boolean(
    value &&
      typeof value === "object" &&
      "sessionExpired" in value &&
      value.sessionExpired === true &&
      "redirectTo" in value &&
      typeof value.redirectTo === "string",
  );
}
