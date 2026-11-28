import { describe, expect, it } from "vitest";
import { authErrorCopyFor } from "@/lib/auth-errors";
import { authErrorCopy } from "@/lib/copy";
import { safeNext } from "@/lib/safe-next";

describe("authErrorCopyFor", () => {
  it("maps duplicate email sign-up to the approved sign-in copy", () => {
    expect(
      authErrorCopyFor({
        code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
        status: 422,
      }),
    ).toBe(authErrorCopy.duplicate);
  });

  it("maps invalid credentials, including Google-only accounts, to wrong-method copy", () => {
    expect(
      authErrorCopyFor({ code: "INVALID_EMAIL_OR_PASSWORD", status: 401 }),
    ).toBe(authErrorCopy.wrongMethod);
  });

  it("maps a blocked Google link to the password-account copy", () => {
    expect(authErrorCopyFor({ code: "account_not_linked" })).toBe(
      authErrorCopy.googleBlocked,
    );
    expect(
      authErrorCopyFor({
        code: "OAUTH_LINK_ERROR",
        message: "account not linked",
      }),
    ).toBe(authErrorCopy.googleBlocked);
  });

  it("falls back to generic copy for unknown errors", () => {
    expect(authErrorCopyFor({})).toBe(authErrorCopy.generic);
    expect(authErrorCopyFor({ code: "SOMETHING_ELSE", status: 500 })).toBe(
      authErrorCopy.generic,
    );
  });
});

describe("safeNext", () => {
  it("keeps same-origin paths and drops external or malformed values", () => {
    expect(safeNext("/dashboard/menu?from=invite")).toBe(
      "/dashboard/menu?from=invite",
    );
    expect(safeNext("https://example.test")).toBeUndefined();
    expect(safeNext("//example.test")).toBeUndefined();
    expect(safeNext(["/dashboard", "/other"])).toBe("/dashboard");
    expect(safeNext(undefined)).toBeUndefined();
  });
});
