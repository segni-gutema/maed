/**
 * Pure rules shared by the Settings sheet and its Server Actions. Better Auth
 * enforces the same password boundaries on the server; these checks give the
 * owner fast inline feedback before a request is made.
 */

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export type PasswordMode = "change" | "set";

export type PasswordIssue =
  | "currentRequired"
  | "tooShort"
  | "tooLong"
  | "mismatch";

export type PasswordValues = {
  current: string;
  next: string;
  confirm: string;
};

/**
 * `change` edits an existing credential password and needs the current one.
 * `set` adds a first password to a Google-only account, so there is nothing to
 * confirm first.
 */
export function passwordIssue(
  values: PasswordValues,
  mode: PasswordMode,
): PasswordIssue | null {
  if (mode === "change" && !values.current) return "currentRequired";
  if (values.next.length < PASSWORD_MIN_LENGTH) return "tooShort";
  if (values.next.length > PASSWORD_MAX_LENGTH) return "tooLong";
  if (values.next !== values.confirm) return "mismatch";
  return null;
}

/**
 * A handle or URL is accepted, matching onboarding. A leading @ is stripped so
 * `instagram.com/<handle>` is always a valid public link.
 */
export function normalizeInstagram(value: string | null | undefined): string | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  return trimmed.startsWith("@") ? trimmed.slice(1) : trimmed;
}
