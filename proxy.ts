import { getSessionCookie } from "better-auth/cookies";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { REQUEST_PATH_HEADER } from "@/lib/request-path";

/**
 * Optimistic, cookie-only redirect. This is NOT an auth boundary: the cookie
 * is not validated here and no database query is made. The dashboard layout
 * and every Server Action verify the session and venue ownership.
 */
export function proxy(request: NextRequest): NextResponse {
  const next = `${request.nextUrl.pathname}${request.nextUrl.search}`;

  if (!getSessionCookie(request)) {
    const signInUrl = new URL("/sign-in", request.url);
    signInUrl.searchParams.set("next", next);
    return NextResponse.redirect(signInUrl);
  }

  // The layout rechecks the real session. Pass the requested path along so an
  // expired cookie still returns the owner to where they were headed.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(REQUEST_PATH_HEADER, next);
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
