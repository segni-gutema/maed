import "server-only";
import QRCode from "qrcode";
import { siteUrl } from "@/app/lib/public-menu/site-url";

/**
 * The demo menu is seeded at this fixed slug. Its public URL and QR code are
 * derived from the app origin so a different deployment domain stays correct.
 */
export const DEMO_MENU_PATH = "/m/demo";

export function demoMenuUrl(): string {
  return `${siteUrl()}${DEMO_MENU_PATH}`;
}

export function demoMenuDisplayUrl(): string {
  return demoMenuUrl().replace(/^https?:\/\//, "");
}

export async function demoMenuQrSvg(): Promise<string> {
  return QRCode.toString(demoMenuUrl(), {
    type: "svg",
    margin: 1,
    width: 600,
    errorCorrectionLevel: "M",
    color: { dark: "#1f1a17", light: "#ffffff" },
  });
}
