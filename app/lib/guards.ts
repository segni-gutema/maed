import "server-only";

import { cache } from "react";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import db from "@/app/db";
import { venue } from "@/app/db/schema";
import { requestPathFromHeaders } from "@/lib/request-path";
import { safeNext } from "@/lib/safe-next";
import { auth, type Session } from "./auth";

/** Every protected page, layout and Server Action starts with this check. */
export async function getSession(): Promise<Session | null> {
  return auth.api.getSession({ headers: await headers() });
}

export function signInPath(next?: string): string {
  const safe = safeNext(next);
  return safe ? `/sign-in?next=${encodeURIComponent(safe)}` : "/sign-in";
}

export async function requireSession(next?: string): Promise<Session> {
  const session = await getSession();
  if (!session) redirect(signInPath(next));
  return session;
}

/**
 * The layout, the page and its guards can all ask for the same venue in one
 * request; `cache` collapses those reads into a single query.
 */
export const getOwnedVenue = cache(async function getOwnedVenue(userId: string) {
  const [row] = await db
    .select()
    .from(venue)
    .where(eq(venue.ownerId, userId))
    .limit(1);
  return row ?? null;
});

async function requestedPath(fallback: string): Promise<string> {
  return requestPathFromHeaders(await headers(), fallback);
}

/** The proxy is optimistic only; this is the real dashboard boundary. */
export async function requireDashboard(fallback = "/dashboard"): Promise<Session> {
  const session = await requireSession(await requestedPath(fallback));
  const owned = await getOwnedVenue(session.user.id);
  if (!owned) redirect("/onboarding/step1");
  return session;
}

/** Once step 1 creates a venue the wizard is not re-enterable. */
export async function requireOnboarding(fallback = "/onboarding/step1"): Promise<Session> {
  const session = await requireSession(await requestedPath(fallback));
  const owned = await getOwnedVenue(session.user.id);
  if (owned) redirect("/dashboard");
  return session;
}

/** Where an authenticated owner should land after sign-in. */
export async function destinationAfterSignIn(userId: string): Promise<string> {
  const owned = await getOwnedVenue(userId);
  return owned ? "/dashboard" : "/onboarding/step1";
}
