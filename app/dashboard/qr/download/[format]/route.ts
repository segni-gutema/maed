import { getSession, getOwnedVenue } from "@/app/lib/guards";
import { logFunnelEvent } from "@/app/lib/funnel";
import { siteUrl } from "@/app/lib/public-menu/site-url";
import {
  publicMenuUrl,
  renderQrPng,
  renderQrSvg,
  type QrDownloadFormat,
} from "@/lib/qr";

type DownloadFormat = {
  format: QrDownloadFormat;
  extension: "svg" | "png";
  contentType: string;
  render: (url: string) => Promise<BodyInit>;
};

const FORMATS: Record<string, DownloadFormat> = {
  svg: {
    format: "SVG",
    extension: "svg",
    contentType: "image/svg+xml; charset=utf-8",
    render: async (url) => (await renderQrSvg(url)).markup,
  },
  png: {
    format: "PNG",
    extension: "png",
    contentType: "image/png",
    render: async (url) =>
      new Blob([new Uint8Array(await renderQrPng(url))], { type: "image/png" }),
  },
};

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
  const download = FORMATS[segment];
  if (!download) return new Response("Not found", { status: 404 });

  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });

  const venue = await getOwnedVenue(session.user.id);
  if (!venue) return new Response("Not found", { status: 404 });
  if (!venue.publishedAt) {
    return new Response("Publish your menu first", { status: 409 });
  }

  const body = await download.render(publicMenuUrl(siteUrl(), venue.slug));

  await logFunnelEvent("qr_download", {
    venueId: venue.id,
    userId: session.user.id,
    format: download.format,
  });

  return new Response(body, {
    headers: {
      "Content-Type": download.contentType,
      "Content-Disposition": `attachment; filename="maed-${venue.slug}-qr.${download.extension}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
