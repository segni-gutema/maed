import type { Metadata } from "next";
import { LandingPage as Landing } from "@/components/landing";
import { siteUrl } from "@/app/lib/public-menu/site-url";

const TITLE = "maed — Digital menus for Ethiopian restaurants";
const DESCRIPTION =
  "A beautiful digital menu your guests scan in seconds. Update prices and sold-out dishes instantly. No app, no reprinting, no commission. Free during the pilot.";
const OG_TITLE = "maed — Beautiful digital menus for Ethiopian restaurants";
const OG_DESCRIPTION =
  "A live menu your guests scan in seconds. Free during the pilot, 7 December 2026 – 3 January 2027.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    title: OG_TITLE,
    description: OG_DESCRIPTION,
    url: "/",
    siteName: "maed",
    type: "website",
    images: [
      {
        url: "/default-card.png",
        width: 1200,
        height: 630,
        alt: OG_TITLE,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: OG_TITLE,
    description: OG_DESCRIPTION,
    images: ["/default-card.png"],
  },
};

export default function LandingPage() {
  return <Landing />;
}
