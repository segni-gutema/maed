"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { setUtmAttribution } from "@/app/lib/utm-actions";
import { readUtmFromLocation } from "@/lib/utm";

/**
 * Captures UTM campaign parameters from the current URL and persists them as
 * the first-party `maed_utm` cookie (30 days, SameSite=Lax, Secure in
 * production). Runs on mount and on client-side route changes so attribution
 * is captured wherever the visitor lands.
 *
 * A visit without UTM params never touches the cookie, so an existing
 * `maed_utm` is preserved.
 */
export function UtmCapture() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const utm = readUtmFromLocation(searchParams.toString());
    if (utm) {
      void setUtmAttribution(utm);
    }
  }, [pathname, searchParams]);

  return null;
}
