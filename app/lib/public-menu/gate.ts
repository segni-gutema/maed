import "server-only";

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SLUG_PATTERN } from "@/lib/slug";
import { lookupSlug } from "@/app/lib/slug-lookup";
import type { MenuNotFoundKind } from "./copy";
import { menuNotFoundDocument } from "./not-found-html";

/**
 * The public-menu gate runs in a Route Handler, before the page streams, so
 * every non-published slug gets a real 404 status under Cache Components.
 * `notFound()` inside a streamed page can only produce a 200.
 *
 * Proxy is deliberately not involved: it is cookie-only and never queries the
 * database (see `proxy.ts` and issue #25).
 */
export function menuNotFoundResponse(kind: MenuNotFoundKind): NextResponse {
  return new NextResponse(menuNotFoundDocument(kind), {
    status: 404,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "x-robots-tag": "noindex, nofollow",
      "cache-control": "no-store",
    },
  });
}

export async function menuGateResponse(
  request: NextRequest,
  rawSlug: string,
): Promise<Response> {
  const slug = rawSlug.replace(/\/$/, "");

  if (!SLUG_PATTERN.test(slug)) return menuNotFoundResponse("unknown");

  const { venue: venueRow, retired } = await lookupSlug(slug);

  if (!venueRow || retired) return menuNotFoundResponse("unknown");
  if (!venueRow.publishedAt) return menuNotFoundResponse("unavailable");

  // Route Handlers cannot rewrite to a page. Forward the rendered public-menu
  // page instead; the browser keeps `/m/<slug>` and the 200 status, while the
  // 404 decisions above are made before any streaming starts.
  const upstream = await fetch(new URL(`/m-view/${slug}`, request.url), {
    headers: request.headers,
    cache: "no-store",
  });
  const headers = new Headers(upstream.headers);
  headers.delete("content-encoding");
  headers.delete("content-length");
  headers.delete("transfer-encoding");

  return new Response(upstream.body, {
    status: upstream.status,
    headers,
  });
}
