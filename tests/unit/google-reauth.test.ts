import { describe, expect, it, vi } from "vitest";
import {
  GOOGLE_AUTH_TIME_SKEW_MS,
  isRecentGoogleAuthClaim,
  verifyGoogleReauthEvidence,
  type GoogleIdTokenClaims,
} from "@/lib/google-reauth";

const ACCOUNT_ID = "google-sub-123";
const CLIENT_ID = "google-client-id.apps.googleusercontent.com";

function claims(overrides: GoogleIdTokenClaims = {}): GoogleIdTokenClaims {
  return {
    sub: ACCOUNT_ID,
    auth_time: 1_700_000_000,
    ...overrides,
  };
}

describe("isRecentGoogleAuthClaim", () => {
  const now = 1_700_000_000_000;
  const challengeIssuedAt = now - 60_000;

  it("accepts a Google authentication inside the challenge window", () => {
    expect(
      isRecentGoogleAuthClaim(claims({ auth_time: (now - 30_000) / 1000 }), {
        accountId: ACCOUNT_ID,
        challengeIssuedAt,
        now,
      }),
    ).toBe(true);
  });

  it("rejects a silent re-auth that reuses an older Google login", () => {
    expect(
      isRecentGoogleAuthClaim(
        claims({ auth_time: (challengeIssuedAt - 5 * 60_000) / 1000 }),
        { accountId: ACCOUNT_ID, challengeIssuedAt, now },
      ),
    ).toBe(false);
  });

  it("fails closed when the provider does not return auth_time", () => {
    expect(
      isRecentGoogleAuthClaim(claims({ auth_time: undefined }), {
        accountId: ACCOUNT_ID,
        challengeIssuedAt,
        now,
      }),
    ).toBe(false);
  });

  it("rejects evidence for a different Google subject", () => {
    expect(
      isRecentGoogleAuthClaim(
        claims({
          sub: "another-sub",
          auth_time: (now - 30_000) / 1000,
        }),
        { accountId: ACCOUNT_ID, challengeIssuedAt, now },
      ),
    ).toBe(false);
  });

  it("rejects an auth_time in the future beyond the skew allowance", () => {
    expect(
      isRecentGoogleAuthClaim(
        claims({ auth_time: (now + GOOGLE_AUTH_TIME_SKEW_MS * 2) / 1000 }),
        { accountId: ACCOUNT_ID, challengeIssuedAt, now },
      ),
    ).toBe(false);
  });

  it("rejects missing claims", () => {
    expect(
      isRecentGoogleAuthClaim(null, {
        accountId: ACCOUNT_ID,
        challengeIssuedAt,
        now,
      }),
    ).toBe(false);
  });
});

describe("verifyGoogleReauthEvidence", () => {
  const now = 1_700_000_000_000;
  const challengeIssuedAt = now - 60_000;

  it("accepts a freshly authenticated Google token for the linked account", async () => {
    const verify = vi
      .fn()
      .mockResolvedValue(claims({ auth_time: (now - 10_000) / 1000 }));

    await expect(
      verifyGoogleReauthEvidence({
        idToken: "google-id-token",
        accountId: ACCOUNT_ID,
        challengeIssuedAt,
        clientId: CLIENT_ID,
        now,
        verify,
      }),
    ).resolves.toBe(true);

    expect(verify).toHaveBeenCalledWith({
      token: "google-id-token",
      audience: CLIENT_ID,
    });
  });

  it("rejects a token that proves an old Google login", async () => {
    await expect(
      verifyGoogleReauthEvidence({
        idToken: "google-id-token",
        accountId: ACCOUNT_ID,
        challengeIssuedAt,
        clientId: CLIENT_ID,
        now,
        verify: async () =>
          claims({ auth_time: (challengeIssuedAt - 5 * 60_000) / 1000 }),
      }),
    ).resolves.toBe(false);
  });

  it("fails closed when there is no token, client id, or verifier result", async () => {
    const base = {
      accountId: ACCOUNT_ID,
      challengeIssuedAt,
      clientId: CLIENT_ID,
      now,
    };

    await expect(
      verifyGoogleReauthEvidence({ ...base, idToken: null }),
    ).resolves.toBe(false);
    await expect(
      verifyGoogleReauthEvidence({ ...base, idToken: "token", clientId: undefined }),
    ).resolves.toBe(false);
    await expect(
      verifyGoogleReauthEvidence({ ...base, idToken: "token", verify: async () => null }),
    ).resolves.toBe(false);
  });

  it("fails closed when the verifier throws", async () => {
    await expect(
      verifyGoogleReauthEvidence({
        idToken: "token",
        accountId: ACCOUNT_ID,
        challengeIssuedAt,
        clientId: CLIENT_ID,
        now,
        verify: async () => {
          throw new Error("jwks unavailable");
        },
      }),
    ).resolves.toBe(false);
  });
});
