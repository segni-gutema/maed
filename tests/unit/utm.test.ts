import { describe, expect, it } from "vitest";
import { parseUtmAttribution, readUtmFromLocation } from "@/lib/utm";

describe("parseUtmAttribution", () => {
  it("returns null for a missing or empty cookie", () => {
    expect(parseUtmAttribution(null)).toBeNull();
    expect(parseUtmAttribution(undefined)).toBeNull();
    expect(parseUtmAttribution("")).toBeNull();
  });

  it("reads the five approved fields from a JSON object", () => {
    expect(
      parseUtmAttribution(
        JSON.stringify({
          source: "instagram",
          medium: "social",
          campaign: "pilot",
          content: "hero",
          term: "ethiopian-food",
        }),
      ),
    ).toEqual({
      source: "instagram",
      medium: "social",
      campaign: "pilot",
      content: "hero",
      term: "ethiopian-food",
    });
  });

  it("accepts utm_-prefixed keys", () => {
    expect(
      parseUtmAttribution(
        JSON.stringify({
          utm_source: "telegram",
          utm_medium: "messaging",
          utm_campaign: "launch",
        }),
      ),
    ).toEqual({
      source: "telegram",
      medium: "messaging",
      campaign: "launch",
    });
  });

  it("decodes a URI-encoded JSON cookie", () => {
    const raw = encodeURIComponent(
      JSON.stringify({ source: "whatsapp", campaign: "soft-launch" }),
    );

    expect(parseUtmAttribution(raw)).toEqual({
      source: "whatsapp",
      campaign: "soft-launch",
    });
  });

  it("tolerates a query-string style cookie", () => {
    expect(parseUtmAttribution("utm_source=email&utm_medium=newsletter")).toEqual(
      {
        source: "email",
        medium: "newsletter",
      },
    );
  });

  it("trims values, drops unknown fields, and ignores non-strings", () => {
    expect(
      parseUtmAttribution(
        JSON.stringify({
          source: "  instagram  ",
          medium: "",
          campaign: 42,
          unknown: "discarded",
        }),
      ),
    ).toEqual({ source: "instagram" });
  });

  it("caps each value at 200 characters", () => {
    const long = "x".repeat(250);
    const parsed = parseUtmAttribution(JSON.stringify({ source: long }));

    expect(parsed?.source).toHaveLength(200);
  });

  it("returns null when nothing usable is present", () => {
    expect(parseUtmAttribution(JSON.stringify({ source: "" }))).toBeNull();
    expect(parseUtmAttribution("not-json-or-query-string")).toBeNull();
    expect(parseUtmAttribution(JSON.stringify(["source", "instagram"]))).toBeNull();
  });
});

describe("readUtmFromLocation", () => {
  it("returns null when no UTM params are present", () => {
    expect(readUtmFromLocation("")).toBeNull();
    expect(readUtmFromLocation("?foo=bar")).toBeNull();
  });

  it("reads the five approved UTM params from a query string", () => {
    expect(
      readUtmFromLocation(
        "?utm_source=instagram&utm_medium=social&utm_campaign=pilot&utm_content=hero&utm_term=food",
      ),
    ).toEqual({
      source: "instagram",
      medium: "social",
      campaign: "pilot",
      content: "hero",
      term: "food",
    });
  });

  it("ignores non-UTM params and trims values", () => {
    expect(
      readUtmFromLocation("?utm_source=%20telegram%20&ref=abc"),
    ).toEqual({
      source: "telegram",
    });
  });
});
