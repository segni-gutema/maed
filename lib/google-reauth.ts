import { verifyGoogleIdToken } from "better-auth/social-providers";

/**
 * Tolerance for clock skew between Google and this server.
 */
export const GOOGLE_AUTH_TIME_SKEW_MS = 60 * 1000;

export type GoogleIdTokenClaims = {
  sub?: unknown;
  auth_time?: unknown;
  iat?: unknown;
};

export type GoogleIdTokenVerifier = (input: {
  token: string;
  audience: string | string[];
}) => Promise<GoogleIdTokenClaims | null>;

export type GoogleReauthEvidenceInput = {
  idToken: string | null | undefined;
  accountId: string;
  challengeIssuedAt: number;
  clientId: string | undefined;
  now?: number;
  verify?: GoogleIdTokenVerifier;
};

/**
 * Validates provider-issued recent-authentication evidence. A mere new Better
 * Auth session is not proof: the verified Google ID token must belong to the
 * linked Google account and carry an `auth_time` inside the window that starts
 * when this deletion challenge was issued. Missing evidence fails closed.
 */
export function isRecentGoogleAuthClaim(
  claims: GoogleIdTokenClaims | null | undefined,
  expected: {
    accountId: string;
    challengeIssuedAt: number;
    now: number;
    skewMs?: number;
  },
): boolean {
  if (!claims) return false;

  const skewMs = expected.skewMs ?? GOOGLE_AUTH_TIME_SKEW_MS;
  if (typeof claims.sub !== "string" || claims.sub !== expected.accountId) {
    return false;
  }

  if (typeof claims.auth_time !== "number" || !Number.isFinite(claims.auth_time)) {
    return false;
  }

  const authTimeMs = claims.auth_time * 1000;
  return (
    authTimeMs >= expected.challengeIssuedAt - skewMs &&
    authTimeMs <= expected.now + skewMs
  );
}

/**
 * Verifies the Google-issued ID token stored on the linked account, then checks
 * its `sub` and `auth_time` claims. The default verifier checks the issuer,
 * audience, signature and maximum token age against Google's JWKS.
 */
export async function verifyGoogleReauthEvidence(
  input: GoogleReauthEvidenceInput,
): Promise<boolean> {
  if (!input.clientId || !input.idToken) return false;

  const verify = input.verify ?? verifyGoogleIdToken;
  let claims: GoogleIdTokenClaims | null;
  try {
    claims = await verify({
      token: input.idToken,
      audience: input.clientId,
    });
  } catch {
    return false;
  }

  return isRecentGoogleAuthClaim(claims, {
    accountId: input.accountId,
    challengeIssuedAt: input.challengeIssuedAt,
    now: input.now ?? Date.now(),
  });
}
