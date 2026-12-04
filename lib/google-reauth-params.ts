/**
 * Authorization parameters forced on the deletion re-authentication redirect.
 * `prompt=login` makes Google show the account picker/consent again even when a
 * Google session already exists, and `max_age=0` makes the provider treat the
 * authentication as stale so a fresh `auth_time` claim is issued. Without those
 * parameters a silent Google redirect can reuse an old login.
 */
export const GOOGLE_REAUTH_AUTHORIZATION_PARAMS = {
  prompt: "login",
  max_age: "0",
} as const;
