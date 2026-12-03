import type { UtmAttribution } from "@/lib/utm";
import type { QrDownloadFormat } from "@/lib/qr";
import type { FunnelEventType } from "@/app/db/schema/funnel";

export type FunnelMetadataInput = {
  /** Auth method for `signup_complete`; email addresses are never accepted. */
  method?: "google" | "email";
  /** Menu link for `venue_created`. */
  slug?: string;
  /** Downloaded asset for `qr_download`. */
  format?: QrDownloadFormat;
  utm?: UtmAttribution | null;
};

/**
 * Builds the approved metadata payload for a funnel event. Only the five UTM
 * fields, the signup method, the venue slug and the QR format are persisted;
 * callers cannot leak an email address into pilot analytics.
 */
export function buildFunnelMetadata(
  eventType: FunnelEventType,
  input: FunnelMetadataInput,
): Record<string, unknown> | null {
  const metadata: Record<string, unknown> = {};

  if (eventType === "signup_complete" && input.method) {
    metadata.method = input.method;
  }
  if (eventType === "venue_created" && input.slug) {
    metadata.slug = input.slug;
  }
  if (eventType === "qr_download" && input.format) {
    metadata.format = input.format;
  }
  for (const [key, value] of Object.entries(input.utm ?? {})) {
    if (typeof value === "string") metadata[`utm_${key}`] = value;
  }

  return Object.keys(metadata).length > 0 ? metadata : null;
}
