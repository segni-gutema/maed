import type { UtmAttribution } from "@/lib/utm";
import type { QrDownloadFormat } from "@/lib/qr";
import type { FunnelEventType } from "@/app/db/schema/funnel";

export type FunnelMetadataInput = {
  /** Auth method for `signup_complete`; email addresses are never accepted. */
  method?: "google" | "email";
  /** Menu link for `venue_created` and `first_publish`. */
  slug?: string;
  /** Downloaded asset for `qr_download`. */
  format?: QrDownloadFormat;
  /** Menu size when `first_publish` happens. */
  categoryCount?: number;
  itemCount?: number;
  utm?: UtmAttribution | null;
};

/**
 * Builds the approved metadata payload for a funnel event. Only the five UTM
 * fields, the signup method, the venue slug, the QR format and the first
 * publish counts are persisted; callers cannot leak an email address into
 * pilot analytics.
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
  if (eventType === "first_publish") {
    if (input.slug) metadata.slug = input.slug;
    if (input.categoryCount !== undefined) {
      metadata.category_count = input.categoryCount;
    }
    if (input.itemCount !== undefined) metadata.item_count = input.itemCount;
  }
  if (eventType === "qr_download" && input.format) {
    metadata.format = input.format;
  }
  for (const [key, value] of Object.entries(input.utm ?? {})) {
    if (typeof value === "string") metadata[`utm_${key}`] = value;
  }

  return Object.keys(metadata).length > 0 ? metadata : null;
}
