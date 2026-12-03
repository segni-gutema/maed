import { getSession, getOwnedVenue } from "@/app/lib/guards";
import { logFunnelEvent } from "@/app/lib/funnel";
import { siteUrl } from "@/app/lib/public-menu/site-url";
import {
  publicMenuUrl,
  qrDownloadMetadata,
  renderQrPng,
  renderQrSvg,
  type QrDownloadFormat,
} from "@/lib/qr";

// Downloads depend on the session and must never be cached by a shared layer.
// The request-time session read is what keeps this route dynamic.

const FORMAT_BY_SEGMENT: Record<string, QrDownloadFormat> = {
  svg: "SVG",
  png: "PNG",
};

function notFound(): Response {
  return new Response("Not found", { status: 404 });
}

/**
 * Streams the generated QR asset and records `qr_download`. The event carries
 * the format plus the first-party UTM attribution; no email is ever included.
 * Unpublished menus stay locked, matching the QR tab.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ format: string }> },
) {
  const { format: segment } = await params;
  const format = FORMAT_BY_SEGMENT[segment];
  if (!format) return notFound();

  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });

  const venue = await getOwnedVenue(session.user.id);
  if (!venue) return notFound();
  if (!venue.publishedAt) {
    return new Response("Publish your menu first", { status: 409 });
  }

  const url = publicMenuUrl(siteUrl(), venue.slug);
  const filename = `maed-${venue.slug}-qr.${segment}`;

  const body =
    format === "SVG"
      ? (await renderQrSvg(url)).markup
      : new Uint8Array(await renderQrPng(url));

  await logFunnelEvent("qr_download", {
    venueId: venue.id,
    userId: session.user.id,
    ...qrDownloadMetadata(format),
  });

  return new Response(body, {
    headers: {
      "Content-Type":
        format === "SVG" ? "image/svg+xml; charset=utf-8" : "image/png",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}