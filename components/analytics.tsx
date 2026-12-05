"use client";

import { Analytics } from "@vercel/analytics/next";
import { isDemoAnalyticsEvent } from "@/lib/analytics";

export function ProductAnalytics() {
  return (
    <Analytics
      beforeSend={(event) => (isDemoAnalyticsEvent(event) ? null : event)}
    />
  );
}
