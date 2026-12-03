import QRCode from "qrcode";

/**
 * QR assets for the owner's permanent public menu link (#36, V1 spec §10).
 *
 * Generation uses the zero-dependency `qrcode` library with Level-H error
 * correction (~30% recovery), a four-module quiet zone (ISO minimum), dark
 * modules on a light background, and no center logo. The encoded payload is
 * always the permanent public URL, never a tracking or short-lived link.
 */

export const QR_QUIET_ZONE_MODULES = 4;

export const QR_DARK = "#1f1a17";
export const QR_LIGHT = "#ffffff";
const QR_PNG_WIDTH = 1024;

export type QrDownloadFormat = "A6" | "SVG" | "PNG";

/** Same-origin input is trusted: `/m/<slug>` is the permanent public link. */
export function publicMenuUrl(origin: string, slug: string): string {
  return `${origin.replace(/\/+$/, "")}/m/${slug}`;
}

export type QrSymbol = {
  /** Unit-square path in a grid that includes the quiet zone. */
  path: string;
  /** Modules in the symbol itself, excluding the quiet zone. */
  moduleCount: number;
  /** Modules including the quiet zone; the path's coordinate space. */
  totalModules: number;
};

/**
 * Builds the Level-H module matrix once so both the standalone QR assets and
 * the composed A6 card draw exactly the same symbol and quiet zone.
 */
export function renderQrSymbol(url: string): QrSymbol {
  const qr = QRCode.create(url, { errorCorrectionLevel: "H" });
  const moduleCount = qr.modules.size;
  const totalModules = moduleCount + QR_QUIET_ZONE_MODULES * 2;
  const segments: string[] = [];

  for (let row = 0; row < moduleCount; row += 1) {
    for (let column = 0; column < moduleCount; column += 1) {
      if (!qr.modules.get(row, column)) continue;
      segments.push(
        `M${column + QR_QUIET_ZONE_MODULES} ${row + QR_QUIET_ZONE_MODULES}h1v1h-1z`,
      );
    }
  }

  return { path: segments.join(""), moduleCount, totalModules };
}

export type QrSvg = {
  markup: string;
  moduleCount: number;
};

/**
 * Vector QR for print. Modules are drawn as exact unit squares inside a
 * quiet-zone viewBox so the symbol stays sharp at any print resolution.
 */
export async function renderQrSvg(url: string): Promise<QrSvg> {
  const { path, moduleCount, totalModules } = renderQrSymbol(url);

  const markup =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalModules}" height="${totalModules}" ` +
    `viewBox="0 0 ${totalModules} ${totalModules}" shape-rendering="crispEdges" role="img" ` +
    `aria-label="QR code for ${escapeXml(url)}">` +
    `<rect width="${totalModules}" height="${totalModules}" fill="${QR_LIGHT}"/>` +
    `<path fill="${QR_DARK}" d="${path}"/>` +
    `</svg>`;

  return { markup, moduleCount };
}

/**
 * Raster QR for screens and print shops that ask for a bitmap. The quiet zone
 * and module grid come from the same Level-H matrix as the SVG.
 */
export async function renderQrPng(url: string): Promise<Buffer> {
  return QRCode.toBuffer(url, {
    type: "png",
    errorCorrectionLevel: "H",
    margin: QR_QUIET_ZONE_MODULES,
    width: QR_PNG_WIDTH,
    color: { dark: QR_DARK, light: QR_LIGHT },
    rendererOpts: { deflateLevel: 9 },
  });
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
