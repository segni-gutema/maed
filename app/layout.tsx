import type { Metadata } from "next";
import {
  DM_Sans,
  Noto_Sans_Ethiopic,
  Playfair_Display,
} from "next/font/google";
import "./globals.css";
import { Suspense } from "react";
import { cn } from "@/lib/utils";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { UtmCapture } from "@/components/utm-capture";

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display",
  display: "swap",
  adjustFontFallback: true,
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ui",
  display: "swap",
  adjustFontFallback: true,
});

const notoSansEthiopic = Noto_Sans_Ethiopic({
  subsets: ["ethiopic", "latin"],
  weight: ["400", "500", "700"],
  variable: "--font-ethiopic",
  display: "swap",
  adjustFontFallback: true,
});

export const metadata: Metadata = {
  title: "maed — Digital menus for Ethiopian restaurants",
  description:
    "A beautiful digital menu your guests scan in seconds. Update prices and sold-out dishes instantly. No app, no reprinting, no commission. Free during the pilot.",
  openGraph: {
    title: "maed — Beautiful digital menus for Ethiopian restaurants",
    description:
      "A live menu your guests scan in seconds. Free during the pilot, 7 December 2026 – 3 January 2027.",
    type: "website",
  },
  icons: [{ rel: "icon", url: "/favicon.svg", type: "image/svg+xml" }],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={cn(
        "h-full antialiased",
        dmSans.variable,
        notoSansEthiopic.variable,
        playfairDisplay.variable,
      )}
    >
      <body className="min-h-full flex flex-col">
        <Suspense fallback={null}>
          <UtmCapture />
        </Suspense>
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
