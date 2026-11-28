import { authErrorCopy } from "./copy";

export type AuthErrorInput = {
  code?: string | null;
  status?: number | null;
  message?: string | null;
};

/**
 * Map Better Auth 1.7 errors and OAuth callback errors to the approved copy.
 * `code` is the reliable signal; `message` is only used for the OAuth link
 * failure, which arrives as a callback query error rather than a JSON body.
 */
export function authErrorCopyFor(error: AuthErrorInput): string {
  const code = error.code?.toLowerCase() ?? "";
  const message = error.message?.toLowerCase() ?? "";

  if (
    code === "user_already_exists_use_another_email" ||
    code === "user_already_exists"
  ) {
    return authErrorCopy.duplicate;
  }

  if (
    code === "invalid_email_or_password" ||
    (error.status === 401 && !code)
  ) {
    return authErrorCopy.wrongMethod;
  }

  if (
    code === "account_not_linked" ||
    code === "oauth_link_error" ||
    code === "email_not_verified" ||
    message === "account not linked" ||
    message === "account_not_linked"
  ) {
    return authErrorCopy.googleBlocked;
  }

  return authErrorCopy.generic;
}
