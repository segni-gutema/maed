import { describe, expect, it } from "vitest";
import { buildFunnelMetadata } from "@/lib/funnel-metadata";

describe("buildFunnelMetadata", () => {
  it("uses the approved method and flat UTM keys for signup_complete", () => {
    expect(
      buildFunnelMetadata("signup_complete", {
        method: "google",
        utm: { source: "instagram", medium: "social" },
      }),
    ).toEqual({ method: "google", utm_source: "instagram", utm_medium: "social" });
  });

  it("includes the slug and UTM values for venue_created", () => {
    expect(
      buildFunnelMetadata("venue_created", {
        slug: "selam-kitchen",
        utm: { campaign: "pilot" },
      }),
    ).toEqual({ slug: "selam-kitchen", utm_campaign: "pilot" });
  });

  it("includes the menu size and UTM values for first_publish", () => {
    expect(
      buildFunnelMetadata("first_publish", {
        slug: "selam-kitchen",
        categoryCount: 4,
        itemCount: 14,
        utm: { source: "instagram" },
      }),
    ).toEqual({
      slug: "selam-kitchen",
      category_count: 4,
      item_count: 14,
      utm_source: "instagram",
    });
  });

  it("does not carry fields that belong to another event", () => {
    const metadata = buildFunnelMetadata("signup_complete", {
      method: "email",
      slug: "selam-kitchen",
      utm: { term: "pilot" },
    });
    expect(metadata).toEqual({ method: "email", utm_term: "pilot" });
    expect(JSON.stringify(metadata)).not.toContain("slug");
    expect(Object.keys(metadata!)).not.toContain("email");
  });

  it("records the QR download format with UTM and without an email", () => {
    const metadata = buildFunnelMetadata("qr_download", {
      format: "PNG",
      slug: "selam-kitchen",
      utm: { source: "pilot" },
    });

    expect(metadata).toEqual({ format: "PNG", utm_source: "pilot" });
    expect(JSON.stringify(metadata)).not.toContain("email");
  });

  it("returns null when there is nothing approved to record", () => {
    expect(buildFunnelMetadata("qr_download", {})).toBeNull();
  });
});
