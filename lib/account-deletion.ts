import { createHmac, timingSafeEqual } from "node:crypto";

export const DELETE_ACCOUNT_REAUTH_COOKIE = "maed_delete_reauth";
export const DELETE_ACCOUNT_REAUTH_TTL_MS = 10 * 60 * 1000;
export const DELETE_ACCOUNT_GOOGLE_COOKIE = "maed_delete_google";
export const GOOGLE_REAUTH_CHALLENGE_TTL_MS = 10 * 60 * 1000;

export function authSecret(): string {
  return process.env.BETTER_AUTH_SECRET ?? "";
}

/**
 * A short-lived proof that the owner just re-authenticated. The final delete
 * action requires it, so a stale signed-in session cannot remove an account on
 * its own. It is bound to both the user id and the session id, so a proof
 * copied into another session cannot be replayed, and it expires quickly.
 */
export function createDeletionProof(
  userId: string,
  sessionId: string,
  secret: string,
  now: number = Date.now(),
): string {
  const expiresAt = now + DELETE_ACCOUNT_REAUTH_TTL_MS;
  const payload = `${userId}:${sessionId}:${expiresAt}`;
  const signature = sign(payload, secret);

  return `${payload}:${signature}`;
}

export function verifyDeletionProof(
  value: string | undefined,
  userId: string,
  sessionId: string,
  secret: string,
  now: number = Date.now(),
): boolean {
  if (!value || !secret) return false;

  const parts = value.split(":");
  if (parts.length !== 4) return false;

  const [proofUserId, proofSessionId, rawExpiresAt, signature] = parts;
  if (proofUserId !== userId || proofSessionId !== sessionId) return false;

  const expiresAt = Number(rawExpiresAt);
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return false;

  const expected = sign(
    `${proofUserId}:${proofSessionId}:${rawExpiresAt}`,
    secret,
  );
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  return (
    actualBuffer.length === expectedBuffer.length &&
    timingSafeEqual(actualBuffer, expectedBuffer)
  );
}

export type GoogleReauthChallenge = {
  issuedAt: number;
};

/**
 * The Google flow is a redirect, so the session in the callback is new. This
 * cookie binds the start of that redirect to the user and records when it
 * began; the completion step only accepts a session created after it.
 */
export function createGoogleReauthChallenge(
  userId: string,
  secret: string,
  now: number = Date.now(),
): string {
  const expiresAt = now + GOOGLE_REAUTH_CHALLENGE_TTL_MS;
  const payload = `${userId}:${now}:${expiresAt}`;
  const signature = sign(payload, secret);

  return `${payload}:${signature}`;
}

export function verifyGoogleReauthChallenge(
  value: string | undefined,
  userId: string,
  secret: string,
  now: number = Date.now(),
): GoogleReauthChallenge | null {
  if (!value || !secret) return null;

  const parts = value.split(":");
  if (parts.length !== 4) return null;

  const [challengeUserId, rawIssuedAt, rawExpiresAt, signature] = parts;
  if (challengeUserId !== userId) return null;

  const issuedAt = Number(rawIssuedAt);
  const expiresAt = Number(rawExpiresAt);
  if (
    !Number.isFinite(issuedAt) ||
    !Number.isFinite(expiresAt) ||
    expiresAt <= now ||
    issuedAt > now
  ) {
    return null;
  }

  const expected = sign(
    `${challengeUserId}:${rawIssuedAt}:${rawExpiresAt}`,
    secret,
  );
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  if (
    actualBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(actualBuffer, expectedBuffer)
  ) {
    return null;
  }

  return { issuedAt };
}

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}
