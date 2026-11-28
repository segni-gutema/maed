import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import db from "@/app/db";
import { retiredSlug, venue } from "@/app/db/schema";
import { auth } from "@/app/lib/auth";
import { menuNotFoundDocument } from "@/app/lib/public-menu/not-found-html";

const PUBLIC_MENU_PATH = /^\/m\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/;

function notFoundResponse(kind: "unavailable" | "missing") {
  return new NextResponse(menuNotFoundDocument(kind), {
    status: 404,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "x-robots-tag": "noindex, nofollow",
      "cache-control": "no-store",
    },
  });
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const match = PUBLIC_MENU_PATH.exec(pathname);
  if (match) {
    const slug = match[1];
    const [venueRow] = await db
      .select({ publishedAt: venue.publishedAt })
      .from(venue)
      .where(eq(venue.slug, slug))
      .limit(1);
    const [retiredRow] = await db
      .select({ slug: retiredSlug.slug })
      .from(retiredSlug)
      .where(eq(retiredSlug.slug, slug))
      .limit(1);

    if (!venueRow || retiredRow) return notFoundResponse("missing");
    if (!venueRow.publishedAt) return notFoundResponse("unavailable");
  }

  if (pathname.startsWith("/dashboard")) {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) {
      return NextResponse.redirect(new URL("/sign-in", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard", "/m/:slug*"],
};
