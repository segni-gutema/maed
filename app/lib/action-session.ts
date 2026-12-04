import "server-only";

import { headers } from "next/headers";
import { getSession, signInPath } from "@/app/lib/guards";
import type { Session } from "@/app/lib/auth";
import { sessionCopy } from "@/lib/copy";
import { requestPathFromHeaders } from "@/lib/request-path";
import type { SessionExpiredResult } from "@/lib/session-expired";

/**
 * Server Actions cannot use the page guard's redirect: the client must first
 * save its draft. Return a typed result so every mutation follows the same
 * 401 path, with the current route as the post-sign-in return path.
 */
export async function requireActionSession(
  fallback: string,
): Promise<Session | SessionExpiredResult> {
  const session = await getSession();
  if (session) return session;

  return {
    ok: false,
    sessionExpired: true,
    error: sessionCopy.expired,
    redirectTo: signInPath(
      requestPathFromHeaders(await headers(), fallback),
    ),
  };
}
