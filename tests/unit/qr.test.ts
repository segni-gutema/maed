import { PNG } from "pngjs";
import jsQR from "jsqr";
import { describe, expect, it } from "vitest";
import {
  QR_QUIET_ZONE_MODULES,
  publicMenuUrl,
  qrDownloadMetadata,
  renderQrPng,
  renderQrSvg,
} from "@/lib/qr";

const PUBLIC_URL = "https://maedmenu.vercel.app/m/selam-kitchen";

describe("publicMenuUrl", () => {
  it("builds the permanent public link for a venue slug", () => {
    expect(publicMenuUrl("https://maedmenu.vercel.app", "selam-kitchen")).toBe(
      PUBLIC_URL,
    );
  });

  it("does not double the slash when the origin already ends in one", () => {
    expect(publicMenuUrl("https://maedmenu.vercel.app/", "demo")).toBe(
      "https://maedmenu.vercel.app/m/demo",
    );
  });
});

describe("renderQrPng", () => {
  it("encodes a scannable QR for the permanent public URL", async () => {
    const png = await renderQrPng(PUBLIC_URL);
    const image = PNG.sync.read(png);

    // jsQR is an independent decoder, so a match proves the raster really
    // encodes the URL rather than echoing our own matrix back at us.
    const decoded = jsQR(
      new Uint8ClampedArray(image.data),
      image.width,
      image.height,
    );

    expect(decoded?.data).toBe(PUBLIC_URL);
  });

  it("encodes a scannable QR for the longest slug", async () => {
    const longUrl = `https://maedmenu.vercel.app/m/${"a".repeat(40)}`;
    const png = await renderQrPng(longUrl);
    const image = PNG.sync.read(png);

    const decoded = jsQR(
      new Uint8ClampedArray(image.data),
      image.width,
      image.height,
    );

    expect(decoded?.data).toBe(longUrl);
  });
});

describe("renderQrSvg", () => {
  it("reserves a four-module quiet zone around the symbol", async () => {
    const { markup, moduleCount } = await renderQrSvg(PUBLIC_URL);
    const total = moduleCount + QR_QUIET_ZONE_MODULES * 2;

    expect(QR_QUIET_ZONE_MODULES).toBe(4);
    expect(markup).toContain(`viewBox="0 0 ${total} ${total}"`);
    // The first dark module starts at the quiet zone edge.
    expect(markup).toContain(
      `M${QR_QUIET_ZONE_MODULES} ${QR_QUIET_ZONE_MODULES}`,
    );
  });

  it("draws dark modules on a light background with no embedded logo", async () => {
    const { markup } = await renderQrSvg(PUBLIC_URL);

    expect(markup).toContain('fill="#ffffff"');
    expect(markup).toContain('fill="#1f1a17"');
    expect(markup).not.toContain("<image");
  });
});

describe("qrDownloadMetadata", () => {
  it("records only the downloaded format", () => {
    expect(qrDownloadMetadata("SVG")).toEqual({ format: "SVG" });
    expect(qrDownloadMetadata("PNG")).toEqual({ format: "PNG" });
  });
});