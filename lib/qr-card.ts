import sharp from "sharp";
import { qrCopy } from "./copy";
import {
  QR_DARK,
  QR_LIGHT,
  escapeXml,
  renderQrSymbol,
} from "./qr";

/**
 * Print-ready A6 card composition (#37).
 *
 * The card is authored as SVG in millimetres and rasterised with the same
 * vector source, so the preview, the printed SVG and the 300 dpi PNG stay in
 * sync. Sizes follow V1 spec §10: 105 × 148 mm, 1240 × 1748 px at 300 dpi,
 * 3 mm bleed and a 5 mm safe zone. The QR remains Level-H with the ISO
 * four-module quiet zone.
 */

const MM_PER_INCH = 25.4;
const TRIM_WIDTH_MM = 105;
const TRIM_HEIGHT_MM = 148;
const BLEED_MM = 3;
const SAFE_MM = 5;

export const A6_DPI = 300;
export const A6_BLEED_MM = BLEED_MM;
export const A6_SAFE_MM = SAFE_MM;

export type QrCardOrientation = "portrait" | "landscape";

export type A6Dimensions = {
  widthMm: number;
  heightMm: number;
  widthPx: number;
  heightPx: number;
};

function mmToPx(mm: number): number {
  return Math.round((mm * A6_DPI) / MM_PER_INCH);
}

export const A6: Record<QrCardOrientation, A6Dimensions> = {
  portrait: {
    widthMm: TRIM_WIDTH_MM,
    heightMm: TRIM_HEIGHT_MM,
    widthPx: mmToPx(TRIM_WIDTH_MM),
    heightPx: mmToPx(TRIM_HEIGHT_MM),
  },
  landscape: {
    widthMm: TRIM_HEIGHT_MM,
    heightMm: TRIM_WIDTH_MM,
    widthPx: mmToPx(TRIM_HEIGHT_MM),
    heightPx: mmToPx(TRIM_WIDTH_MM),
  },
};

export type A6CardInput = {
  url: string;
  venueName: string;
  orientation: QrCardOrientation;
  /** Inline data URL so the exported card never depends on a remote image. */
  logoDataUrl?: string | null;
};

export type A6CardSvg = {
  svg: string;
  widthPx: number;
  heightPx: number;
  orientation: QrCardOrientation;
};

const SAFE_PX = mmToPx(SAFE_MM);

const DISPLAY_FONT = "'Playfair Display', Georgia, 'Times New Roman', serif";
const UI_FONT = "'DM Sans', Arial, Helvetica, sans-serif";
const ETHIOPIC_FONT = "'Noto Sans Ethiopic', 'Nyala', sans-serif";

function shortPublicLink(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 1).trimEnd()}…`;
}

function logoBlock(
  logoDataUrl: string | null | undefined,
  x: number,
  y: number,
  size: number,
): string {
  if (!logoDataUrl) return "";
  return (
    `<image href="${escapeXml(logoDataUrl)}" x="${x}" y="${y}" ` +
    `width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet"/>`
  );
}

function wordmark(x: number, baseline: number, scale = 1): string {
  const mainSize = Math.round(64 * scale);
  const subSize = Math.round(26 * scale);
  const subX = x + Math.round(172 * scale);
  return (
    `<text x="${x}" y="${baseline}" font-family="${DISPLAY_FONT}" ` +
    `font-size="${mainSize}" font-weight="700" letter-spacing="-1.5" ` +
    `fill="${QR_DARK}">maed</text>` +
    `<text x="${subX}" y="${baseline}" font-family="${ETHIOPIC_FONT}" ` +
    `font-size="${subSize}" font-weight="500" fill="#a34c2c">ማዕድ</text>`
  );
}

function qrBlock(
  url: string,
  x: number,
  y: number,
  size: number,
): string {
  const { path, totalModules } = renderQrSymbol(url);
  const scale = size / totalModules;
  return (
    `<g transform="translate(${x} ${y}) scale(${scale})" shape-rendering="crispEdges">` +
    `<rect width="${totalModules}" height="${totalModules}" fill="${QR_LIGHT}"/>` +
    `<path fill="${QR_DARK}" d="${path}"/>` +
    `</g>`
  );
}

function scanCaption(
  x: number,
  y: number,
  size: number,
  anchor: "start" | "middle",
): string {
  return (
    `<text x="${x}" y="${y}" text-anchor="${anchor}" ` +
    `font-family="${DISPLAY_FONT}" font-size="${size}" font-weight="600" ` +
    `fill="${QR_DARK}">${escapeXml(qrCopy.scanLabel)}</text>`
  );
}

function shortLinkLine(
  url: string,
  x: number,
  y: number,
  size: number,
  anchor: "start" | "middle",
): string {
  return (
    `<text x="${x}" y="${y}" text-anchor="${anchor}" ` +
    `font-family="${UI_FONT}" font-size="${size}" font-weight="400" ` +
    `fill="#7a6a60">${escapeXml(shortPublicLink(url))}</text>`
  );
}

function portraitBody(input: A6CardInput): string {
  const { widthPx } = A6.portrait;
  const venue = truncate(input.venueName, 34);
  const hasLogo = Boolean(input.logoDataUrl);
  const logoSize = 118;
  const wordmarkX = hasLogo ? SAFE_PX + logoSize + 30 : SAFE_PX;

  const qrSize = 760;
  const qrX = Math.round((widthPx - qrSize) / 2);
  const qrY = 400;

  return (
    `<g id="safe-zone" data-safe-mm="${SAFE_MM}">` +
    logoBlock(input.logoDataUrl, SAFE_PX, SAFE_PX, logoSize) +
    wordmark(wordmarkX, 160) +
    `<text x="${widthPx - SAFE_PX}" y="158" text-anchor="end" ` +
    `font-family="${UI_FONT}" font-size="32" font-weight="600" ` +
    `fill="#7a6a60">${escapeXml(venue)}</text>` +
    qrBlock(input.url, qrX, qrY, qrSize) +
    scanCaption(widthPx / 2, 1290, 58, "middle") +
    shortLinkLine(input.url, widthPx / 2, 1358, 29, "middle") +
    `</g>`
  );
}

function landscapeBody(input: A6CardInput): string {
  const { widthPx } = A6.landscape;
  const venue = truncate(input.venueName, 48);
  const hasLogo = Boolean(input.logoDataUrl);
  const logoSize = 110;
  const wordmarkX = hasLogo ? SAFE_PX + logoSize + 28 : SAFE_PX;

  const qrSize = 680;
  const qrX = SAFE_PX + 30;
  const qrY = 300;
  const textX = qrX + qrSize + 110;

  return (
    `<g id="safe-zone" data-safe-mm="${SAFE_MM}">` +
    logoBlock(input.logoDataUrl, SAFE_PX, SAFE_PX, logoSize) +
    wordmark(wordmarkX, 152, 0.92) +
    `<text x="${widthPx - SAFE_PX}" y="150" text-anchor="end" ` +
    `font-family="${UI_FONT}" font-size="31" font-weight="600" ` +
    `fill="#7a6a60">${escapeXml(venue)}</text>` +
    qrBlock(input.url, qrX, qrY, qrSize) +
    scanCaption(textX, 560, 68, "start") +
    shortLinkLine(input.url, textX, 642, 32, "start") +
    `</g>`
  );
}

export function renderA6CardSvg(input: A6CardInput): A6CardSvg {
  const dimensions = A6[input.orientation];
  const body =
    input.orientation === "portrait"
      ? portraitBody(input)
      : landscapeBody(input);
  const label = `${input.venueName} menu QR card`;

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" ` +
    `width="${dimensions.widthMm}mm" height="${dimensions.heightMm}mm" ` +
    `viewBox="0 0 ${dimensions.widthPx} ${dimensions.heightPx}" ` +
    `data-trim-mm="${dimensions.widthMm}x${dimensions.heightMm}" ` +
    `data-bleed-mm="${BLEED_MM}" data-safe-mm="${SAFE_MM}" ` +
    `data-dpi="${A6_DPI}" data-orientation="${input.orientation}" ` +
    `role="img" aria-label="${escapeXml(label)}">` +
    `<title>${escapeXml(label)}</title>` +
    `<rect id="bleed" x="0" y="0" width="${dimensions.widthPx}" ` +
    `height="${dimensions.heightPx}" fill="${QR_LIGHT}"/>` +
    body +
    `</svg>`;

  return {
    svg,
    widthPx: dimensions.widthPx,
    heightPx: dimensions.heightPx,
    orientation: input.orientation,
  };
}

/**
 * Rasterises the identical vector card at 300 dpi. Resizing to the exact trim
 * pixel size removes sub-pixel rounding from the mm-to-pixel conversion.
 */
export async function renderA6CardPng(input: A6CardInput): Promise<Buffer> {
  const { svg, widthPx, heightPx } = renderA6CardSvg(input);

  return sharp(Buffer.from(svg), { density: A6_DPI })
    .resize(widthPx, heightPx, { fit: "fill" })
    .withMetadata({ density: A6_DPI })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

const MAX_LOGO_BYTES = 2 * 1024 * 1024;

/**
 * Fetches the venue logo and inlines it as a data URL. The card must remain a
 * single portable file, and a missing or slow logo must never block a
 * download; callers fall back to the wordmark alone.
 */
export async function loadA6CardLogo(
  logoUrl: string | null | undefined,
): Promise<string | null> {
  if (!logoUrl) return null;
  if (logoUrl.startsWith("data:")) return logoUrl;

  try {
    const response = await fetch(logoUrl, {
      headers: { Accept: "image/*" },
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
    });
    if (!response.ok) return null;

    const contentType = (response.headers.get("content-type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!contentType.startsWith("image/")) return null;

    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX_LOGO_BYTES) return null;

    return `data:${contentType};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}
