import { getSession, getOwnedVenue } from "@/app/lib/guards";
import { scheduleFunnelEvent } from "@/app/lib/funnel";
import { siteUrl } from "@/app/lib/public-menu/site-url";
import {
  publicMenuUrl,
  renderQrPng,
  renderQrSvg,
  type QrDownloadFormat,
} from "@/lib/qr";
import {
  loadA6CardLogo,
  renderA6CardPng,
  type QrCardOrientation,
} from "@/lib/qr-card";

type DownloadFormat = {
  format: QrDownloadFormat;
  contentType: string;
  filename: (slug: string) => string;
  render: (url: string) => Promise<BodyInit>;
};

const FORMATS: Record<string, DownloadFormat> = {
  svg: {
    format: "SVG",
    contentType: "image/svg+xml; charset=utf-8",
    filename: (slug) => `maed-${slug}-qr.svg`,
    render: async (url) => (await renderQrSvg(url)).markup,
  },
  png: {
    format: "PNG",
    contentType: "image/png",
    filename: (slug) => `maed-${slug}-qr.png`,
    render: async (url) =>
      new Blob([new Uint8Array(await renderQrPng(url))], { type: "image/png" }),
  },
};

function cardOrientation(value: string | null): QrCardOrientation {
  return value === "landscape" ? "landscape" : "portrait";
}

function downloadResponse(
  body: BodyInit,
  contentType: string,
  filename: string,
): Response {
  return new Response(body, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/**
 * Streams the generated QR asset and records `qr_download`. The event carries
 * the format plus the first-party UTM attribution; no email is ever included.
 * Unpublished menus stay locked, matching the QR tab.
 *
 * `/download/a6?orientation=portrait|landscape` returns the composed A6 card
 * rasterised at 300 dpi. `/download/svg` and `/download/png` remain the plain
 * symbol downloads.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ format: string }> },
) {
  const { format: segment } = await params;

  const session = await getSession();
  if (!session) return new Response("Unauthorized", { status: 401 });

  const venue = await getOwnedVenue(session.user.id);
  if (!venue) return new Response("Not found", { status: 404 });
  if (!venue.publishedAt) {
    return new Response("Publish your menu first", { status: 409 });
  }

  const publicUrl = publicMenuUrl(siteUrl(), venue.slug);

  if (segment === "a6") {
    const orientation = cardOrientation(
      new URL(request.url).searchParams.get("orientation"),
    );
    const logoDataUrl = await loadA6CardLogo(venue.logoUrl);
    const png = await renderA6CardPng({
      url: publicUrl,
      venueName: venue.name,
      orientation,
      logoDataUrl,
    });

    scheduleFunnelEvent("qr_download", {
      venueId: venue.id,
      userId: session.user.id,
      format: "A6",
    });

    return downloadResponse(
      new Blob([new Uint8Array(png)], { type: "image/png" }),
      "image/png",
      `maed-${venue.slug}-a6-${orientation}.png`,
    );
  }

  const download = FORMATS[segment];
  if (!download) return new Response("Not found", { status: 404 });

  const body = await download.render(publicUrl);

  scheduleFunnelEvent("qr_download", {
    venueId: venue.id,
    userId: session.user.id,
    format: download.format,
  });

  return downloadResponse(
    body,
    download.contentType,
    download.filename(venue.slug),
  );
}
