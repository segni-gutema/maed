import { describe, expect, it } from "vitest";
import {
  createDeletionProof,
  createGoogleReauthChallenge,
  DELETE_ACCOUNT_REAUTH_TTL_MS,
  GOOGLE_REAUTH_CHALLENGE_TTL_MS,
  verifyDeletionProof,
  verifyGoogleReauthChallenge,
} from "@/lib/account-deletion";

const SECRET = "test-secret";
const USER_ID = "user-123";
const SESSION_ID = "session-abc";

describe("account deletion re-authentication proof", () => {
  it("accepts a fresh proof for the same user and session", () => {
    const now = 1_700_000_000_000;
    const proof = createDeletionProof(USER_ID, SESSION_ID, SECRET, now);

    expect(
      verifyDeletionProof(proof, USER_ID, SESSION_ID, SECRET, now + 1_000),
    ).toBe(true);
  });

  it("rejects an expired proof", () => {
    const now = 1_700_000_000_000;
    const proof = createDeletionProof(USER_ID, SESSION_ID, SECRET, now);

    expect(
      verifyDeletionProof(
        proof,
        USER_ID,
        SESSION_ID,
        SECRET,
        now + DELETE_ACCOUNT_REAUTH_TTL_MS,
      ),
    ).toBe(false);
  });

  it("rejects a proof for another user", () => {
    const now = 1_700_000_000_000;
    const proof = createDeletionProof(USER_ID, SESSION_ID, SECRET, now);

    expect(
      verifyDeletionProof(proof, "someone-else", SESSION_ID, SECRET, now + 1),
    ).toBe(false);
  });

  it("rejects a proof replayed from a different session", () => {
    const now = 1_700_000_000_000;
    const proof = createDeletionProof(USER_ID, SESSION_ID, SECRET, now);

    expect(
      verifyDeletionProof(proof, USER_ID, "another-session", SECRET, now + 1),
    ).toBe(false);
  });

  it("rejects a tampered signature", () => {
    const now = 1_700_000_000_000;
    const proof = createDeletionProof(USER_ID, SESSION_ID, SECRET, now);
    const tampered = `${proof.slice(0, -1)}x`;

    expect(
      verifyDeletionProof(tampered, USER_ID, SESSION_ID, SECRET, now + 1),
    ).toBe(false);
  });

  it("rejects malformed or missing proofs", () => {
    expect(
      verifyDeletionProof(undefined, USER_ID, SESSION_ID, SECRET),
    ).toBe(false);
    expect(verifyDeletionProof("", USER_ID, SESSION_ID, SECRET)).toBe(false);
    expect(
      verifyDeletionProof("not-a-proof", USER_ID, SESSION_ID, SECRET),
    ).toBe(false);
    expect(
      verifyDeletionProof("a:b:c", USER_ID, SESSION_ID, SECRET),
    ).toBe(false);
  });
});

describe("Google re-authentication challenge", () => {
  it("returns the issue time for a valid challenge", () => {
    const now = 1_700_000_000_000;
    const challenge = createGoogleReauthChallenge(USER_ID, SECRET, now);

    expect(verifyGoogleReauthChallenge(challenge, USER_ID, SECRET, now + 1)).toEqual(
      { issuedAt: now },
    );
  });

  it("rejects an expired challenge", () => {
    const now = 1_700_000_000_000;
    const challenge = createGoogleReauthChallenge(USER_ID, SECRET, now);

    expect(
      verifyGoogleReauthChallenge(
        challenge,
        USER_ID,
        SECRET,
        now + GOOGLE_REAUTH_CHALLENGE_TTL_MS,
      ),
    ).toBeNull();
  });

  it("rejects a challenge for another user or a tampered signature", () => {
    const now = 1_700_000_000_000;
    const challenge = createGoogleReauthChallenge(USER_ID, SECRET, now);

    expect(
      verifyGoogleReauthChallenge(challenge, "someone-else", SECRET, now + 1),
    ).toBeNull();
    expect(
      verifyGoogleReauthChallenge(
        `${challenge.slice(0, -1)}x`,
        USER_ID,
        SECRET,
        now + 1,
      ),
    ).toBeNull();
  });

  it("rejects a challenge issued in the future", () => {
    const now = 1_700_000_000_000;
    const challenge = createGoogleReauthChallenge(USER_ID, SECRET, now);

    expect(
      verifyGoogleReauthChallenge(challenge, USER_ID, SECRET, now - 1),
    ).toBeNull();
  });
});
