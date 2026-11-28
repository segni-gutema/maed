import { eq } from "drizzle-orm";
import { getSessionCookie } from "better-auth/cookies";
import { NextRequest, NextResponse } from "next/server";
import db from "@/app/db";
import { retiredSlug, venue } from "@/app/db/schema";
import { type MenuNotFoundKind } from "@/app/lib/public-menu/copy";
import { menuNotFoundDocument } from "@/app/lib/public-menu/not-found-html";

const VALID_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function notFoundResponse(kind: MenuNotFoundKind) {
  return new NextResponse(menuNotFoundDocument(kind), {
    status: 404,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "x-robots-tag": "noindex, nofollow",
      "cache-control": "no-store",
    },
  });
}

/**
 * The public-menu gate runs before streaming so every non-published slug gets
 * a real 404. `notFound()` in the streamed page can only produce a 200 under
 * Cache Components, so the status has to be decided here.
 */
async function menuStateResponse(request: NextRequest) {
  const rawSlug = request.nextUrl.pathname.slice("/m/".length).replace(/\/$/, "");

  if (!VALID_SLUG.test(rawSlug)) return notFoundResponse("unknown");

  const [venueRow] = await db
    .select({ publishedAt: venue.publishedAt })
    .from(venue)
    .where(eq(venue.slug, rawSlug))
    .limit(1);
  const [retiredRow] = await db
    .select({ slug: retiredSlug.slug })
    .from(retiredSlug)
    .where(eq(retiredSlug.slug, rawSlug))
    .limit(1);

  if (!venueRow || retiredRow) return notFoundResponse("unknown");
  if (!venueRow.publishedAt) return notFoundResponse("unavailable");
  return NextResponse.next();
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/m/")) {
    return menuStateResponse(request);
  }

  // Optimistic cookie check only; the dashboard layout enforces the session.
  if (pathname.startsWith("/dashboard")) {
    if (!getSessionCookie(request.headers)) {
      return NextResponse.redirect(new URL("/sign-in", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/m/:path*"],
};
