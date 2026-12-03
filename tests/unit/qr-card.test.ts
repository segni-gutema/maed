import { PNG } from "pngjs";
import jsQR from "jsqr";
import { describe, expect, it } from "vitest";
import {
  A6,
  A6_BLEED_MM,
  A6_DPI,
  A6_SAFE_MM,
  renderA6CardPng,
  renderA6CardSvg,
} from "@/lib/qr-card";

const PUBLIC_URL = "https://maedmenu.vercel.app/m/selam-kitchen";
const VENUE = "Selam Kitchen";

function decodePng(buffer: Buffer): string | null {
  const image = PNG.sync.read(buffer);
  return (
    jsQR(new Uint8ClampedArray(image.data), image.width, image.height)?.data ??
    null
  );
}

describe("renderA6CardSvg", () => {
  it("composes a portrait A6 card at 300 dpi with bleed and a safe zone", async () => {
    const card = await renderA6CardSvg({
      url: PUBLIC_URL,
      venueName: VENUE,
      orientation: "portrait",
    });

    expect(card.widthPx).toBe(1240);
    expect(card.heightPx).toBe(1748);
    expect(card.svg).toContain('width="105mm"');
    expect(card.svg).toContain('height="148mm"');
    expect(card.svg).toContain('viewBox="0 0 1240 1748"');
    expect(card.svg).toContain(`data-bleed-mm="${A6_BLEED_MM}"`);
    expect(card.svg).toContain(`data-safe-mm="${A6_SAFE_MM}"`);
    expect(card.svg).toContain(`data-dpi="${A6_DPI}"`);
    expect(card.svg).toContain('data-orientation="portrait"');
    expect(A6.portrait.widthPx).toBe(1240);
    expect(A6.portrait.heightPx).toBe(1748);
  });

  it("swaps the dimensions for landscape", async () => {
    const card = await renderA6CardSvg({
      url: PUBLIC_URL,
      venueName: VENUE,
      orientation: "landscape",
    });

    expect(card.widthPx).toBe(1748);
    expect(card.heightPx).toBe(1240);
    expect(card.svg).toContain('width="148mm"');
    expect(card.svg).toContain('height="105mm"');
    expect(card.svg).toContain('viewBox="0 0 1748 1240"');
    expect(card.svg).toContain('data-orientation="landscape"');
    expect(A6.landscape.widthPx).toBe(1748);
    expect(A6.landscape.heightPx).toBe(1240);
  });

  it("includes the venue name, scan label and short public link", async () => {
    const { svg } = await renderA6CardSvg({
      url: PUBLIC_URL,
      venueName: VENUE,
      orientation: "portrait",
    });

    expect(svg).toContain("Selam Kitchen");
    expect(svg).toContain("Scan for menu");
    expect(svg).toContain("maedmenu.vercel.app/m/selam-kitchen");
    expect(svg).not.toContain("https://maedmenu.vercel.app/m/selam-kitchen");
  });

  it("embeds a venue logo when supplied without rasterising it", async () => {
    const logoDataUrl = "data:image/png;base64,iVBORw0KGgo=";
    const { svg } = await renderA6CardSvg({
      url: PUBLIC_URL,
      venueName: VENUE,
      orientation: "portrait",
      logoDataUrl,
    });

    expect(svg).toContain("<image");
    expect(svg).toContain(logoDataUrl);
  });
});

describe("renderA6CardPng", () => {
  it("rasterises the portrait card at 1240 × 1748 and keeps the QR scannable", async () => {
    const png = await renderA6CardPng({
      url: PUBLIC_URL,
      venueName: VENUE,
      orientation: "portrait",
    });
    const image = PNG.sync.read(png);

    expect(image.width).toBe(1240);
    expect(image.height).toBe(1748);
    expect(decodePng(png)).toBe(PUBLIC_URL);
  });

  it("rasterises the landscape card at 1748 × 1240 and keeps the QR scannable", async () => {
    const png = await renderA6CardPng({
      url: PUBLIC_URL,
      venueName: VENUE,
      orientation: "landscape",
    });
    const image = PNG.sync.read(png);

    expect(image.width).toBe(1748);
    expect(image.height).toBe(1240);
    expect(decodePng(png)).toBe(PUBLIC_URL);
  });
});
