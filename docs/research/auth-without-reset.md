# Auth flows without password reset — `maed`

Researched 2026-11-23 against the installed `better-auth` **1.7.27**, `@better-auth/drizzle-adapter` **1.7.27**, `next` **16.4.6**, and Better Auth v1.7 docs (`/llms.txt` → version `latest`). Primary sources: installed package source (`node_modules/better-auth/dist`, `node_modules/.pnpm/@better-auth+core@1.7.27`), the Better Auth docs fetched with `tools["better-auth"].search_docs`/`get_doc`, and Google/Vercel first-party help pages. Nothing in `main` was changed; app code is untouched.

## Scope of `maed` v1 auth (from #2 V1 scope contract)

- email/password + Google sign-in
- **no email verification gate**, **no password reset**, **no Resend**
- change password while signed in
- one account → one venue → one menu → categories → items
- first publish deliberate, later edits live; unpublish buried behind a warning

---

## 1. Current wiring (`app/lib/auth.ts`, `app/lib/auth-client.ts`, route)

`app/lib/auth.ts` is minimal and already correct for "no verification, no reset":

```ts
export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: { enabled: true },
  socialProviders: googleClientId && googleClientSecret
    ? { google: { clientId, clientSecret } }
    : {},
  plugins: [nextCookies()], // last plugin; lets auth set cookies from Server Actions
});
```

- `emailAndPassword.requireEmailVerification` is **unset** → no verification gate; signup signs the user in immediately. (Source: `sign-up.mjs` line 155 defaults `shouldReturnGenericDuplicateResponse` to false unless `requireEmailVerification` is set; line 165/228 create new users with `emailVerified: false` but never block login.)
- No `sendResetPassword` is provided → `POST /request-password-reset` and `POST /reset-password` return `RESET_PASSWORD_DISABLED` with a 400. (Source: `password.mjs` line 51.) This is exactly the shipped behavior for v1; nothing extra to disable.
- `nextCookies()` is already last in the plugins array, as Better Auth requires.
- `app/api/auth/[...all]/route.ts` exports `{ GET, POST } = toNextJsHandler(auth)`.

**Missing for production** (recommendations, not code changes yet):
- `BETTER_AUTH_SECRET` present but length/entropy not validated at boot; add a CI/dev check (docs warn on `< 32` chars or low entropy).
- Session config: `expiresIn` 7d default, `updateAge` 1d default, `freshAge` 1d default. For a low-risk pilot, keep defaults; consider `expiresIn: 30d` so returning diners/owners stay signed in across the pilot window.
- `advanced.ipAddress.ipAddressHeaders`: on Vercel, `X-Forwarded-For` is overwritten by Vercel (external IPs not forwarded), so per-IP rate limiting degrades to one shared counter per path unless you set `advanced.ipAddress.disableIpTracking: true` or accept the shared bucket. Vercel sets `x-vercel-ip-country`, `x-vercel-ip-city`, etc., but not a client IP you can trust for rate limiting.

---

## 2. Sessions across Server Components, Server Actions, Route Handlers, `proxy.ts`

- **Server Components:** `await auth.api.getSession({ headers: await headers() })` — full DB-backed validation, one DB read per render. Fine for `/dashboard` pages; avoid on the public menu (cached).
- **Server Actions:** `await auth.api.getSession({ headers: await headers() })` works; cookies must be set via `nextCookies()` (already installed) because raw `cookies()` in an RSC triggers router-cache invalidation and cookie writes are skipped. (Source: `next-js.mjs` after hook checks `RSC` header.)
- **Route handlers:** `auth.api.getSession({ headers })` works identically; auth API routes (`/get-session`) emit `cache-control: no-store` (source: `session.mjs:34`).
- **`proxy.ts`:** Next.js 16 Proxy runs on the Node runtime, cannot set `runtime`, and per Next.js docs should not do slow data fetching or full session management — only optimistic cookie checks. The current `proxy.ts` calls `auth.api.getSession` (a DB read on every request), which contradicts both Next.js guidance and Better Auth's recommendation to use cookie-only checks in proxy. **Switch `proxy.ts` to `getSessionCookie` from `better-auth/cookies`** (cookie-existence only, no DB) and do real session validation inside each protected page/action.

Cookie attributes (source: `cookies/index.mjs` `createCookieGetter`):
- `session_token`: `__Secure-better-auth.session_token` in production, `secure: true`, `sameSite: lax`, `path: /`, `httpOnly: true`, `maxAge: session.expiresIn` (7d).
- `session_data` (cookie cache): same attributes, `maxAge` defaults 300s.
- `account_data`: same, `maxAge` 300s.
- `dont_remember`: no maxAge (session cookie).

Cookie cache is **off by default** when a database is configured (`hasServerSessionStore` is true), so sessions are DB-backed — good for revocation on password change. `cookieCache.refreshCache` is meant for stateless setups; leaving it off with a DB is correct (docs warn otherwise).

---

## 3. Email/password without verification gate

Default flow works out of the box:

- `POST /sign-up/email` creates the user with `emailVerified: false` and links a `credential` account with the scrypt hash (N=16384, r=16, p=1, dkLen=64, source: `password.node.mjs`). No verification email is sent unless `sendVerificationEmail` + `emailAndPassword.requireEmailVerification` or `sendOnSignUp` are configured.
- `POST /sign-in/email` verifies the hash and issues a session regardless of `emailVerified`. A Google SSO sign-in whose email isn't verified triggers a verification dispatch but does **not** block login (source: email concept page).
- Password length policy: 8–128 chars, overridable via `emailAndPassword.minPasswordLength`/`maxPasswordLength`.

Seam to add Resend later: provide `emailAndPassword.sendResetPassword` + `emailVerification.sendVerificationEmail` and a transport module (`app/lib/email.ts`) that calls Resend. No auth config shape change; just swap the transport implementation.

---

## 4. Disabling password reset (already disabled)

Better Auth does not expose a "disable reset" flag; reset is disabled by omission:

```ts
// app/lib/auth.ts — v1 config (no sendResetPassword)
emailAndPassword: { enabled: true },
```

With `sendResetPassword` absent:
- `auth.api.requestPasswordReset` → 400 `RESET_PASSWORD_DISABLED` ("Reset password isn't enabled").
- `auth.api.resetPassword` → 400 `BAD_REQUEST` ("Reset password isn't enabled").
- Client `authClient.requestPasswordReset()` surfaces the same error.

If Resend is added later and reset is wanted, add:

```ts
emailAndPassword: {
  enabled: true,
  sendResetPassword: async ({ user, url, token }, request) => {
    void sendEmail({ to: user.email, subject: "Reset your password", text: url });
  },
}
```

plus a `/reset-password` page calling `authClient.resetPassword({ newPassword, token })`. Revoking other sessions on reset is opt-in via `revokeSessionsOnPasswordReset: true` (default: sessions survive reset).

---

## 5. Change password while signed in

Two server endpoints, both guarded by `sensitiveSessionMiddleware` (authoritative session; no fresh-age requirement in 1.7):

- `POST /change-password` — requires `currentPassword` + `newPassword`, rejects `CREDENTIAL_ACCOUNT_NOT_FOUND` if the user has no credential password (i.e. Google-only users), rejects `INVALID_PASSWORD` on wrong current password, optionally revokes other sessions (`revokeOtherSessions: true`) and issues a new session token.
- `POST /set-password` — server-only, no current password needed; creates or updates the credential password for Google-only users. Rejects `PASSWORD_ALREADY_SET` if a password already exists.

UI requirements for the dashboard settings page:
- Email/password users: `changePassword({ currentPassword, newPassword, revokeOtherSessions })`.
- Google-only users: `setPassword({ newPassword })` (server action wrapping `auth.api.setPassword`).
- Show `CREDENTIAL_ACCOUNT_NOT_FOUND` / `INVALID_PASSWORD` as form errors; do not leak whether an account has a password.

---

## 6. Google OAuth setup and redirect URIs

Provider config is conditional on both env vars being set (current `auth.ts` already does this correctly). Google options used: `clientId`, `clientSecret` only; default scopes are `openid`, `email`, `profile` (Sign in with Google). `email_verified` comes back from Google's ID token/userinfo.

**Authorized redirect URIs (Google Cloud Console → Credentials → OAuth client ID → Web application):**
- Local: `http://localhost:3002/api/auth/callback/google` (matches `BETTER_AUTH_URL=http://localhost:3002` and `next dev --port 3002`)
- Production: `https://maedmenu.vercel.app/api/auth/callback/google`
- Fallback: `https://maedapp.vercel.app/api/auth/callback/google`

**Publishing status for the pilot:** configure the Google OAuth project as **External** with publishing status **Testing**, add the operator and pilot testers as test users (100-user cap). The exception for `userinfo.email`/`userinfo.profile`/`openid` means external users do **not** need to be on the test-user list and authorizations do **not** expire after 7 days when only those scopes are requested (source: Google "Manage App Audience"). That makes the pilot feasible without full OAuth verification. If any additional scopes are added later, the 100-user cap and unverified-app warning apply.

**Do not use `vercel.app` as an Authorized Domain** for the OAuth branding page — Google requires a verified/top-private domain; a `*.vercel.app` subdomain under Vercel's domain will not qualify. The branding page's homepage/privacy/terms links can still point at `maedmenu.vercel.app` for the consent-screen links; only the Authorized Domains registration is restricted.

Account linking behavior for same-email email/password + Google:
- Email/password users are created `emailVerified: false`.
- Implicit linking on Google sign-in requires either `trustedProviders` including `"google"` **or** `userInfo.emailVerified` (Google always verifies), **and** `dbUser.user.emailVerified` (source: `link-account.mjs`, `requireLocalEmailVerified ?? true`). Since email/password users are unverified, a user who signs up with email/password first and then signs in with Google will **not** be implicitly linked — they get `account not linked` and a second account is created.
- Fix: make the onboarding wizard **Google-first** (offer Google before email/password), or add manual linking via `authClient.linkSocial({ provider: "google" })` in settings, or enable `account.accountLinking.disableImplicitLinking: false` (default) plus document the duplicate-account recovery path (manual DB merge by the operator).
- `trustedProviders: ["google"]` alone still does not link an unverified local user; the local email must be verified or the provider trusted **and** local email verified. Since we have no verification gate, do not rely on implicit linking across methods.

---

## 7. Manual/admin recovery without email

No password reset exists in v1, so recovery is operator-manual:

- **Forgotten password (email/password user):** operator resets the credential account password directly in the `account` table (`providerId = 'credential'`, `accountId = user.id`) using a freshly `hashPassword`-ed value (re-exported from `better-auth/crypto`), or via `auth.api.setPassword` if the operator can create a signed-in session as that user. Sessions survive unless revoked.
- **Forgotten password (Google-only user):** user signs in with Google; no password needed. If they later want a password, `setPassword` sets one.
- **Locked/lost account:** operator deletes the user (`user.deleteUser.enabled: true`, opt-in) or edits rows directly; user re-signs up. No self-service deletion email flow.
- **Duplicate account from email/password + Google:** operator merges by reassigning `venue.ownerId` (app-owned foreign key, not in Better Auth tables) and deleting the duplicate user row.

Recommendation: enable `user.deleteUser: { enabled: true }` for the settings page ("Delete my account"), with a warning and no verification email (no email provider in v1). Document that all recovery goes through the operator via WhatsApp/Telegram/email (ticket #12 collects contacts).

---

## 8. Rate limiting for auth endpoints

Defaults (source: `create-context.mjs`, docs rate-limit page):
- Production: enabled, window 10s, max 100/path. Development: disabled unless `enabled: true`.
- Special rules: `/sign-in`, `/sign-up`, `/change-password`, `/change-email` → 3 per 10s; `/request-password-reset`, `/send-verification-email`, `/forget-password`, email-otp paths → 3 per 60s.
- Storage: memory by default → per-instance counters, weak on serverless/Vercel; `storage: "database"` writes a `rateLimit` table (key, count, bigint lastRequest) via the Drizzle adapter. `storage: "secondary-storage"` needs a custom increment.

Recommended v1 config:

```ts
rateLimit: {
  enabled: true,
  window: 60,
  max: 100,
  storage: "database", // shared across instances via Neon
  customRules: {
    "/sign-in/email": { window: 10, max: 3 },
    "/sign-up/email": { window: 10, max: 3 },
    "/sign-in/social": { window: 10, max: 3 },
    "/change-password": { window: 60, max: 5 },
  },
},
advanced: {
  ipAddress: { ipAddressHeaders: ["x-forwarded-for"] }, // Vercel overwrites; accept shared-bucket caveat
},
```

Server-side calls via `auth.api` are **not** rate-limited (docs callout) — only client-initiated HTTP requests. Rate-limit responses set `X-Retry-After`.

---

## 9. Vercel origins and trusted origins

- `baseURL` comes from `BETTER_AUTH_URL` (`http://localhost:3002` locally; production `https://maedmenu.vercel.app`).
- `trustedOrigins` defaults to `baseURL`. For local dev add `http://localhost:3002`; for preview deployments the dynamic baseURL with `allowedHosts: ["*.vercel.app"]` resolves origins from the request `Host`/`X-Forwarded-Host`. Vercel sets `x-forwarded-host` identical to `host` and `x-forwarded-proto` (source: Vercel request-headers docs).
- CSRF/origin check is on by default (`advanced.disableCSRFCheck: false`, `disableOriginCheck: false`). `nextCookies()` plus `auth.api` with headers satisfies it.

---

## 10. Recommended final `app/lib/auth.ts` shape (no app change yet)

```ts
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { nextCookies } from "better-auth/next-js";
import db from "../db";
import * as schema from "@/app/db/schema/auth-schema";

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

export const auth = betterAuth({
  database: drizzleAdapter(db, { provider: "pg", schema }),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL,
  emailAndPassword: {
    enabled: true,
    // no sendResetPassword → password reset disabled (v1)
    // no requireEmailVerification → no verification gate (v1)
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24,      // refresh daily
    freshAge: 60 * 60 * 24,       // 1 day for sensitive ops
  },
  socialProviders: googleClientId && googleClientSecret
    ? { google: { clientId, googleClientSecret } }
    : {},
  account: {
    accountLinking: {
      enabled: true,
      // trustedProviders: ["google"] — see #4 finding: does NOT link unverified local users
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    storage: "database",
    customRules: {
      "/sign-in/email": { window: 10, max: 3 },
      "/sign-up/email": { window: 10, max: 3 },
      "/sign-in/social": { window: 10, max: 3 },
      "/change-password": { window: 60, max: 5 },
    },
  },
  advanced: {
    ipAddress: { ipAddressHeaders: ["x-forwarded-for"] },
  },
  plugins: [nextCookies()],
});
```

---

## 11. Security caveats for Hobby/Vercel

- `BETTER_AUTH_SECRET` must be ≥32 chars high-entropy; production refuses the default secret.
- Cookies are `__Secure-` + `secure` only when `baseURL` is HTTPS or `advanced.useSecureCookies: true`; local `http://localhost:3002` sends non-secure cookies — fine for dev, do not copy to prod.
- `sameSite: lax` on all auth cookies; CSRF/origin checks enforced on state-changing auth endpoints.
- Rate limiting on Vercel degrades to a shared per-path counter (Vercel overwrites `X-Forwarded-For`); accept or disable IP tracking.
- `proxy.ts` must not do DB session checks (Next.js Proxy limitation). Use cookie-only redirect there, real validation in pages/actions.
- No email provider → no password reset, no verification, no change-email confirmation. All recovery is manual by the operator.

---

## Recommendation

Ship `app/lib/auth.ts` essentially as-is, adding only `session`, `rateLimit` (database storage), and `advanced.ipAddress` as above. Do **not** add `sendResetPassword` or `emailVerification.sendVerificationEmail` in v1. Treat Google as the primary sign-in path to avoid the email/password + Google duplicate-account trap; document manual operator recovery for forgotten passwords and duplicate accounts.

---

### Sources

- Better Auth docs v1.7 (latest): `/docs/authentication/email-password`, `/docs/concepts/email`, `/docs/concepts/users-accounts`, `/docs/concepts/session-management`, `/docs/concepts/rate-limit`, `/docs/concepts/cookies`, `/docs/reference/options`, `/docs/authentication/google`, `/docs/integrations/next`, `/docs/guides/1-7-upgrade-guide`.
- Installed source: `node_modules/better-auth/dist/{api/routes,context,cookies,crypto,integrations}/*` and `@better-auth/core` in `.pnpm`.
- Google Help: "Manage App Audience" (Testing status, 100 test users, non-sensitive scope exception), "OAuth App Verification Help Center".
- Vercel docs: request headers (`x-forwarded-host`, `x-forwarded-proto`, `X-Forwarded-For` overwritten), Next.js 16 Proxy reference.
