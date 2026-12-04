import { describe, expect, it } from "vitest";
import { isSafeReturnPath, requestPathFromHeaders } from "@/lib/request-path";

function headersWith(requestPath: string | null): Headers {
  const headers = new Headers();
  if (requestPath !== null) headers.set("x-maed-request-path", requestPath);
  return headers;
}

describe("request path validation", () => {
  it("accepts application-relative dashboard paths", () => {
    expect(isSafeReturnPath("/dashboard")).toBe(true);
    expect(isSafeReturnPath("/dashboard/menu")).toBe(true);
    expect(isSafeReturnPath("/dashboard/menu/cat-1")).toBe(true);
    expect(isSafeReturnPath("/dashboard/menu/cat-1/item-1")).toBe(true);
    expect(isSafeReturnPath("/dashboard/menu/cat-1/new")).toBe(true);
  });

  it("rejects absolute URLs", () => {
    expect(isSafeReturnPath("https://evil.com/dashboard")).toBe(false);
    expect(isSafeReturnPath("http://evil.com/x")).toBe(false);
    expect(isSafeReturnPath("https://app.example.test/x")).toBe(false);
  });

  it("rejects protocol-relative URLs", () => {
    expect(isSafeReturnPath("//evil.com/x")).toBe(false);
    expect(isSafeReturnPath("//app.example.test/x")).toBe(false);
  });

  it("rejects script and data schemes", () => {
    expect(isSafeReturnPath("javascript:alert(1)")).toBe(false);
    expect(isSafeReturnPath("data:text/html,<script>")).toBe(false);
  });

  it("rejects paths without a leading slash", () => {
    expect(isSafeReturnPath("dashboard/menu")).toBe(false);
    expect(isSafeReturnPath("relative/path")).toBe(false);
    expect(isSafeReturnPath("")).toBe(false);
  });

  it("falls back for missing or unsafe header values", () => {
    expect(requestPathFromHeaders(headersWith(null), "/dashboard/menu")).toBe(
      "/dashboard/menu",
    );
    expect(
      requestPathFromHeaders(headersWith("https://evil.com"), "/dashboard/menu"),
    ).toBe("/dashboard/menu");
    expect(
      requestPathFromHeaders(headersWith("//evil.com/x"), "/dashboard/menu"),
    ).toBe("/dashboard/menu");
    expect(
      requestPathFromHeaders(headersWith("javascript:alert(1)"), "/dashboard"),
    ).toBe("/dashboard");
    expect(requestPathFromHeaders(headersWith(""), "/dashboard")).toBe(
      "/dashboard",
    );
  });

  it("returns safe header values as the return path", () => {
    expect(
      requestPathFromHeaders(headersWith("/dashboard/menu/cat-1"), "/dashboard"),
    ).toBe("/dashboard/menu/cat-1");
    expect(
      requestPathFromHeaders(headersWith("/dashboard/menu/cat-1/new"), "/dashboard"),
    ).toBe("/dashboard/menu/cat-1/new");
  });
});
