"use server";

import { and, eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { APIError } from "better-auth/api";
import { getCookies } from "better-auth/cookies";
import db from "@/app/db";
import {
  account,
  category,
  item,
  retiredSlug,
  session as sessionTable,
  user,
  venue,
} from "@/app/db/schema";
import { auth } from "@/app/lib/auth";
import { getSignInMethods } from "@/app/lib/auth-accounts";
import { deletePublicBlobs } from "@/app/lib/blob";
import { getOwnedVenue, requireDashboard } from "@/app/lib/guards";
import { revalidateVenueSafely } from "@/app/lib/public-menu/actions";
import { deleteAccountCopy } from "@/lib/copy";
import {
  authSecret,
  createDeletionProof,
  createGoogleReauthChallenge,
  DELETE_ACCOUNT_GOOGLE_COOKIE,
  DELETE_ACCOUNT_REAUTH_COOKIE,
  DELETE_ACCOUNT_REAUTH_TTL_MS,
  GOOGLE_REAUTH_CHALLENGE_TTL_MS,
  verifyDeletionProof,
  verifyGoogleReauthChallenge,
} from "@/lib/account-deletion";
import { verifyGoogleReauthEvidence } from "@/lib/google-reauth";
import {
  clearPasswordReauthFailures,
  isPasswordReauthThrottled,
  recordPasswordReauthFailure,
} from "@/lib/reauth-throttle";

export type ActionResult = { ok: true } | { ok: false; error: string };
export type ReauthResult = ActionResult;
export type DeleteAccountResult = ActionResult;

// Use Better Auth's freshAge (1 day) as specified: "A session older than
// the Better Auth freshAge (1 day) must re-authenticate."
const FRESH_AGE_MS = 24 * 60 * 60 * 1000;

function clearAuthCookies(store: Awaited<ReturnType<typeof cookies>>): void {
  const authCookies = getCookies(auth.options);
  for (const cookie of [
    authCookies.sessionToken,
    authCookies.sessionData,
    authCookies.dontRememberToken,
  ]) {
    // Better Auth prefixes the name with `__Secure-` when it expects HTTPS,
    // which differs from the local HTTP runtime. Clear both spellings.
    store.delete(cookie.name);
    store.delete(cookie.name.replace(/^__Secure-/, ""));
  }
}

async function rememberDeletionReauth(
  userId: string,
  sessionId: string,
): Promise<ReauthResult> {
  const secret = authSecret();
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not configured");

  const store = await cookies();
  store.set(
    DELETE_ACCOUNT_REAUTH_COOKIE,
    createDeletionProof(userId, sessionId, secret),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Math.floor(DELETE_ACCOUNT_REAUTH_TTL_MS / 1000),
      expires: new Date(Date.now() + DELETE_ACCOUNT_REAUTH_TTL_MS),
    },
  );

  return { ok: true };
}

function reauthFailure(error: unknown): ReauthResult {
  console.error("[account-deletion] re-authentication failed", error);
  return { ok: false, error: deleteAccountCopy.reauth.error };
}

/** Step 1 for credential accounts: prove ownership with the current password. */
export async function verifyDeletionPasswordAction(
  input: unknown,
): Promise<ReauthResult> {
  const session = await requireDashboard("/dashboard/settings");
  const password =
    input && typeof input === "object" && "password" in input
      ? String((input as { password?: unknown }).password ?? "")
      : "";

  if (!password) {
    return { ok: false, error: deleteAccountCopy.reauth.error };
  }

  if (await isPasswordReauthThrottled(session.user.id)) {
    return { ok: false, error: deleteAccountCopy.reauth.error };
  }

  try {
    await auth.api.verifyPassword({
      body: { password },
      headers: await headers(),
    });
  } catch (error) {
    if (error instanceof APIError && error.body?.code === "INVALID_PASSWORD") {
      // A failed attempt never mints a proof and counts toward the per-user
      // throttle so the password cannot be brute-forced through this action.
      await recordPasswordReauthFailure(session.user.id);
      return { ok: false, error: deleteAccountCopy.reauth.error };
    }
    console.error("[account-deletion] password re-authentication failed", error);
    return { ok: false, error: deleteAccountCopy.reauth.error };
  }

  await clearPasswordReauthFailures(session.user.id);

  try {
    return await rememberDeletionReauth(session.user.id, session.session.id);
  } catch (error) {
    return reauthFailure(error);
  }
}

/**
 * Starts the Google redirect. The challenge cookie binds the redirect to this
 * user; completion additionally requires fresh provider-issued `auth_time`
 * evidence, not merely a new session.
 */
export async function startGoogleDeletionReauthAction(): Promise<ReauthResult> {
  const session = await requireDashboard("/dashboard/settings");
  const { hasGoogle } = await getSignInMethods(session.user.id);

  if (!hasGoogle) {
    return { ok: false, error: deleteAccountCopy.reauth.error };
  }

  const secret = authSecret();
  if (!secret) return reauthFailure(new Error("BETTER_AUTH_SECRET missing"));

  const store = await cookies();
  store.set(
    DELETE_ACCOUNT_GOOGLE_COOKIE,
    createGoogleReauthChallenge(session.user.id, secret),
    {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: Math.floor(GOOGLE_REAUTH_CHALLENGE_TTL_MS / 1000),
      expires: new Date(Date.now() + GOOGLE_REAUTH_CHALLENGE_TTL_MS),
    },
  );

  return { ok: true };
}

/**
 * Step 1 for Google accounts. A new Better Auth session is not enough: the
 * flow must have been started by this user, the session must be new, and the
 * linked Google account's provider-issued ID token must carry an `auth_time`
 * inside the challenge window. Missing or stale provider evidence fails closed.
 */
export async function completeGoogleDeletionReauthAction(): Promise<ReauthResult> {
  const session = await requireDashboard("/dashboard/settings");
  const { hasGoogle } = await getSignInMethods(session.user.id);

  if (!hasGoogle) {
    return { ok: false, error: deleteAccountCopy.reauth.error };
  }

  const store = await cookies();
  const challenge = verifyGoogleReauthChallenge(
    store.get(DELETE_ACCOUNT_GOOGLE_COOKIE)?.value,
    session.user.id,
    authSecret(),
  );

  // Consume the challenge whether or not it is valid so it cannot be replayed
  // to mint more than one deletion proof.
  store.delete(DELETE_ACCOUNT_GOOGLE_COOKIE);

  if (!challenge) {
    return { ok: false, error: deleteAccountCopy.reauth.error };
  }

  const [googleAccount] = await db
    .select({ idToken: account.idToken, accountId: account.accountId })
    .from(account)
    .where(
      and(
        eq(account.userId, session.user.id),
        eq(account.providerId, "google"),
      ),
    )
    .limit(1);

  if (!googleAccount) {
    return { ok: false, error: deleteAccountCopy.reauth.error };
  }

  const sessionCreatedAt = session.session.createdAt.getTime();
  const age = Date.now() - sessionCreatedAt;
  if (
    sessionCreatedAt < challenge.issuedAt ||
    age < 0 ||
    age >= FRESH_AGE_MS
  ) {
    return { ok: false, error: deleteAccountCopy.reauth.error };
  }

  const recentGoogleAuth = await verifyGoogleReauthEvidence({
    idToken: googleAccount.idToken,
    accountId: googleAccount.accountId,
    challengeIssuedAt: challenge.issuedAt,
    clientId: process.env.GOOGLE_CLIENT_ID,
  });
  if (!recentGoogleAuth) {
    return { ok: false, error: deleteAccountCopy.reauth.error };
  }

  try {
    return await rememberDeletionReauth(session.user.id, session.session.id);
  } catch (error) {
    return reauthFailure(error);
  }
}

/**
 * The one irreversible write: retire the slug, remove the venue, auth rows and
 * user in a single transaction, then clean up images and cookies best-effort.
 */
export async function deleteAccountAction(
  input: unknown,
): Promise<DeleteAccountResult> {
  const session = await requireDashboard("/dashboard/settings");
  const owned = await getOwnedVenue(session.user.id);
  if (!owned) return { ok: false, error: deleteAccountCopy.confirm.error };

  const confirmation =
    input && typeof input === "object" && "confirmation" in input
      ? String((input as { confirmation?: unknown }).confirmation ?? "")
      : "";
  if (confirmation !== "DELETE") {
    return { ok: false, error: deleteAccountCopy.confirm.error };
  }

  const store = await cookies();
  const proof = store.get(DELETE_ACCOUNT_REAUTH_COOKIE)?.value;
  if (
    !verifyDeletionProof(
      proof,
      session.user.id,
      session.session.id,
      authSecret(),
    )
  ) {
    return { ok: false, error: deleteAccountCopy.reauth.error };
  }

  const itemPhotos = await db
    .select({ photoUrl: item.photoUrl })
    .from(item)
    .innerJoin(category, eq(item.categoryId, category.id))
    .where(eq(category.venueId, owned.id));

  const blobUrls = [
    owned.logoUrl,
    owned.coverUrl,
    ...itemPhotos.map((row) => row.photoUrl),
  ].filter((url): url is string => Boolean(url));

  try {
    await db.transaction(async (tx) => {
      await tx
        .insert(retiredSlug)
        .values({ slug: owned.slug })
        .onConflictDoNothing();

      const deletedVenue = await tx
        .delete(venue)
        .where(and(eq(venue.id, owned.id), eq(venue.ownerId, session.user.id)))
        .returning({ id: venue.id });
      if (deletedVenue.length === 0) {
        throw new Error("Venue no longer belongs to this account");
      }

      // The live schema cascades both, but deleting explicitly keeps the
      // contract true if a future migration changes the FK behaviour.
      await tx.delete(sessionTable).where(eq(sessionTable.userId, session.user.id));
      await tx.delete(account).where(eq(account.userId, session.user.id));
      await tx.delete(user).where(eq(user.id, session.user.id));
    });
  } catch (error) {
    console.error("[account-deletion] transaction failed", error);
    return { ok: false, error: deleteAccountCopy.confirm.error };
  }

  for (const url of blobUrls) {
    try {
      await deletePublicBlobs(url);
    } catch (error) {
      // The rows are gone; an orphaned Blob is accepted and only logged.
      console.error("[account-deletion] failed to delete blob", url, error);
    }
  }

  await revalidateVenueSafely(owned.id);

  store.delete(DELETE_ACCOUNT_REAUTH_COOKIE);
  clearAuthCookies(store);

  return { ok: true };
}
