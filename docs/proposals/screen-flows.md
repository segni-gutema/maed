# Screen Flows & State Catalogue — maed Pilot v1

**Ticket:** [#10 Screen flows and state catalogue](https://github.com/segni-gutema/maed/issues/10)
**Status:** Proposed — awaiting explicit user approval.
**Branch:** `proposal/screen-flows`
**Depends on:** V1 scope (#2), schema contract (#9), auth research (#4), dashboard prototype (#8), media/QR research

---

## 0. Route Map

| Route | Purpose | Auth | Notes |
|-------|---------|------|-------|
| `/` | Landing (marketing) | public | Hero, demo, FAQ, CTA |
| `/sign-in` | Email/password + Google | public | No email verification, no reset |
| `/sign-up` | Email/password + Google | public | Same page as sign-in (tabbed) |
| `/onboarding/step1` | Venue name + slug | required | Auto-route if no venue |
| `/onboarding/step2` | Logo, cover, address, phone, IG | required | Skippable |
| `/onboarding/step3` | First category + item | required | Skippable |
| `/dashboard` | Hub: checklist + quick actions | required | Tabs shell: Home / Menu / QR / Settings |
| `/dashboard/menu` | Category list → tap to items | required | Empty state → add category |
| `/dashboard/menu/:categoryId` | Item list for category | required | Inline price edit, availability toggle |
| `/dashboard/menu/:categoryId/new` | New item sheet (explicit Save) | required | Photo upload, tags, description |
| `/dashboard/menu/:categoryId/:itemId` | Edit item sheet (explicit Save) | required | |
| `/dashboard/qr` | QR preview + downloads | required | Locked until published |
| `/dashboard/settings` | Venue details, password, danger zone | required | Unpublish, delete account |
| `/m/:slug` | Public menu (cached) | public | Fast, SEO, OG tags |
| `/m/:slug` (unpublished) | Branded unavailable page | public | HTTP 404, `noindex` |
| `/m/unknown` | Branded 404 page | public | HTTP 404, `noindex` |
| `/account-deleted` | Post-deletion confirmation | public | HTTP 200, `noindex`; no session |

**Navigation rules:**
- Tabs persist bottom nav: Home / Menu / QR / Settings.
- Item editor is a route (not a modal) — back button returns to category.
- Onboarding steps push routes; back button steps backward.
- Route guards: unauthenticated `/dashboard/*` → `/sign-in?next=...`; authenticated `/sign-in` → `/dashboard` (or `/onboarding/step1` when no venue exists). `/dashboard/*` without a venue → `/onboarding/step1`; `/onboarding/*` with a venue → `/dashboard` (the wizard is not re-enterable after step 1).
- 401 on any mutating action → save draft to `sessionStorage` → redirect to `/sign-in?redirect=...` → restore after re-auth.

---

## 1. Signup → Onboarding → First Publish → QR

### 1.1 Signup / Sign-in ( `/sign-in` )

**Tabs:** Create account / Sign in
**Google button:** Primary CTA ("Continue with Google") — shown first.
**Email/password:** Secondary ("or continue with email").
**No email verification gate:** Sign-up signs in immediately.
**No password reset:** Sign-in shows helper: "No password reset yet. If you're locked out, message us on WhatsApp."
**Duplicate email handling:**
- Email/password sign-up with an existing email → inline error: "An account with this email already exists. Sign in instead."
- Google sign-in where the email belongs to an existing email/password account → blocked by Better Auth (`account_not_linked`) because the local email is unverified. Show: "This email is already registered with a password. Sign in with your password, or message us on WhatsApp if you're locked out."
- Email/password sign-in where the account is Google-only → generic "Email or password is incorrect. If you signed up with Google, use Continue with Google."
- There is **no self-serve link-Google flow** in v1. Owners sign in with the method they created; duplicate accounts are merged by the operator (see §9.3). This is why Google is offered first.

**Validation:**
- Email: browser `type="email"` + server `z.email()`
- Password: 8–128 chars, `autocomplete="new-password"` on sign-up

**Loading/Error:**
- Button spinner: "Creating…" / "Signing in…"
- Banner error for: invalid credentials, network failure, Google popup blocked.

### 1.2 Onboarding Step 1 — Venue Name & Slug ( `/onboarding/step1` )

**Fields:**
| Field | Type | Validation | Error Copy |
|-------|------|------------|------------|
| Restaurant name | text, required | 2–60 chars, trim, collapse whitespace | "Add your restaurant name." / "Use at least 2 characters." / "Keep it under 60 characters." |
| Menu link (slug) | text, required | 3–40 chars, `^[a-z0-9]+(-[a-z0-9]+)*$`, not reserved, not taken, live check on blur | "Choose a link name." / "Use at least 3 characters." / "Use 40 characters or fewer." / "Use lowercase letters, numbers and hyphens only." / "Don't start or end with a hyphen." / "That link name is reserved. Try another." / "That link name is taken. Try another." |

**Auto-suggest:** Slug from Latin venue name via `slugify()` (NFKD, remove diacritics, lowercase, collapse non-alnum to `-`, trim `-`, slice 40).
**Non-Latin names:** Slug field blank + helper: "Enter a Latin link name (e.g. `selam-restaurant`)."
**Reserved words:** `api`, `auth`, `dashboard`, `m`, `menu`, `qr`, `settings`, `demo`, `signin`, `signup`, `onboarding`, `preview`, `admin`, `health`, `robots`, `sitemap`, `favicon`, `manifest`, `sw`, `well-known`, `assets`, `static`, `images`, `img`, `uploads`, `files`, `api`, `v1`, `v2`, `graphql`, `rest`, `webhook`, `callback`, `oauth`, `login`, `logout`, `register`, `password`, `reset`, `verify`, `confirm`, `unsubscribe`, `privacy`, `terms`, `legal`, `cookie`, `gdpr`, `contact`, `support`, `help`, `faq`, `about`, `blog`, `news`, `press`, `careers`, `jobs`, `team`, `company`, `partner`, `affiliate`, `referral`, `promo`, `discount`, `offer`, `sale`, `free`, `trial`, `demo`, `test`, `staging`, `dev`, `prod`, `production`, `local`, `localhost`, `account-deleted`.

**Live availability check:** On blur, debounced 300ms → `GET /api/slug/check?slug=...` → inline status pill (✓ Available / ✗ Taken / ✗ Reserved).
**Lock after first publish:** Slug field disabled in Settings after `first_published_at` is set. Server action rejects slug change if `first_published_at IS NOT NULL`.

**CTA:** "Continue" (disabled until valid).
**Back:** Returns to `/` (landing); no venue row exists yet, so there is no draft to destroy.
**Skip:** Not allowed on step 1.

### 1.3 Onboarding Step 2 — Branding & Contact ( `/onboarding/step2` ) — Optional

**Fields:** Logo (square), Cover (wide), Address (≤120), Phone (≤30), Instagram (handle or URL, ≤40). All optional.
**Photo constraints:** JPEG/PNG/WebP, 10 MB input → client compress to ≤1600px max dimension, WebP, ~800 KB target (`browser-image-compression`). One photo each.
**Upload gating:** Save button disabled while upload in progress; shows spinner.
**CTAs:** "Continue" (saves) / "Skip for now" (routes to step 3).
**Back:** Returns to step 1 (preserves step 1 data).

### 1.4 Onboarding Step 3 — First Category & Item ( `/onboarding/step3` ) — Optional

**Fields:**
| Field | Type | Validation | Error Copy |
|-------|------|------------|------------|
| Category name | text, required | 2–40 chars, unique within venue | "Add a category name." / "Use 40 characters or fewer." / "This category already exists." |
| Dish name | text, required | 2–80 chars, unique within category | "Add a dish name." / "Use 80 characters or fewer." / "This dish already exists in this category." |
| Price (ETB) | number, required | 1–9,999,999 santim (ETB × 100), inputmode=decimal | "Add a price." / "Use a number like 240 or 240.50." / "Price must be more than 0." / "Price looks too high." |

**Mini preview:** Shows item as it will appear on public menu.
**CTAs:** "Finish setup" (creates category + item) / "Skip for now" (completes onboarding).
**Back:** Returns to step 2.

### 1.5 Post-Onboarding → Dashboard Hub

**Auto-route logic (only step 1 is a gate):**
- No venue → `/onboarding/step1`
- Venue exists → `/dashboard`, even if steps 2–3 were skipped or abandoned
- There is no `onboarding_completed` column. Steps 2–3 are optional and become dashboard checklist items; a returning owner is never forced back into the wizard.

**Resume / skip / back behavior:**

| Point | Back | Skip | Resume after leaving |
|-------|------|------|----------------------|
| Step 1 (venue + slug) | Returns to `/` (landing); no venue row exists yet, so nothing is lost | Not offered — venue name + slug are required | No venue → next sign-in starts step 1 again |
| Step 2 (branding/contact) | Returns to step 1 with saved values loaded | "Skip for now" discards local-only field/file selections and goes to step 3. Uploads only start on Continue, so no orphan blobs | Venue exists → dashboard; edit branding later via Settings → Venue details |
| Step 3 (first category/item) | Returns to step 2 with saved values loaded | "Skip for now" discards the entered category/item and goes to dashboard; if the form has content, show "Discard this dish?" confirm | Venue exists → dashboard; add dishes later via Menu → Add dish |

**Dashboard Hub ( `/dashboard` — Home tab ):**
- **Published:** "Live · N items" badge, public link with copy button, "View menu" + "QR code" buttons, checklist (all 3 done), menu summary card → Menu tab.
- **Draft:** "Draft · only you can see this", progress card (X of 3 done), checklist with current step highlighted, primary CTA for next step, menu summary card.

### 1.6 Menu Editing ( Menu tab )

**Category list:** Cards with item count + sold-out count. Tap → item list.
**Empty category list:** "Your menu is empty" + "Add your first category" button.
**Category options (⋯ menu):** Rename / Delete (cascades items, confirms).
**Item list:** Rows with thumbnail (photo or gradient placeholder), name, meta (availability + up to 2 tags), price button (tap to edit inline), availability switch.
**Inline price edit:** Tap price → input `inputmode="decimal"` → blur/Enter saves instantly (no dirty state, no discard guard). Invalid input shows inline error, keeps field open (does not revert).
**Availability toggle:** Instant save, toast "Marked sold out" / "Marked available".
**Add item:** FAB or empty-state button → `/dashboard/menu/:categoryId/new` (sheet route).
**Item editor (route):** Explicit Save button. Fields: name, description (≤200), price, photo (optional, one), tags (multi-select from fixed enum), availability. Discard guard on back/close if dirty (see §6).

### 1.7 First Publish ( Hub → Publish modal )

**Gate:** Requires ≥1 item total. If 0 items → toast "Add at least one dish first" + navigate to Menu tab.
**Publish modal:**
- Summary: N categories · M items, public link.
- Checklist: "Diners can open your menu", "Your QR code starts working", "Future edits save instantly".
- **Permanent-link warning:** "Your link is permanent after publishing because printed QR codes point to it. You can still edit your menu anytime."
- CTA: "Publish now" (primary) / "Not yet" (secondary).
- Loading: spinner "Publishing…" (850ms min).
- Error: "Couldn't publish. Check your connection and try again." + retry.
- Success: "You're live" sheet → "Get your QR code" / "View your menu" / "Back to dashboard".
- Funnel event: `first_publish` (only first time `first_published_at` is set).

### 1.8 QR Download ( QR tab )

**Locked state (unpublished):** "Publish your menu first" + "Publish menu" / "Preview menu" buttons.
**Published state:**
- A6 card preview (portrait): venue name/logo, QR (Level H, 4-module quiet zone), "Scan for menu", short URL.
- Actions: "Download A6 card" / "SVG" / "PNG" / "Copy menu link".
- Instruction card: "Test it before you print" (3 steps) + "Printed QR codes are permanent. If you unpublish, they stop working."
- Print shop tip: "Ask for 300dpi on thick matte paper. The A6 card is sized for a table tent."
- `qrDownloaded` flag set in `localStorage` (survives logout). Funnel event: `qr_download` with `{ format: "A6|SVG|PNG" }`.

---

## 2. Validation Rules & Error Copy

### 2.1 Field Validation Summary

| Entity | Field | Constraints | Error Copy |
|--------|-------|-------------|------------|
| Venue | name | 2–60 chars, trim | "Add your restaurant name." / "Use at least 2 characters." / "Keep it under 60 characters." |
| Venue | slug | 3–40, `^[a-z0-9]+(-[a-z0-9]+)*$`, unique, not reserved | "Choose a link name." / "Use at least 3 characters." / "Use 40 characters or fewer." / "Use lowercase letters, numbers and hyphens only." / "Don't start or end with a hyphen." / "That link name is reserved. Try another." / "That link name is taken. Try another." |
| Venue | address | ≤120 chars | (no inline error; silent trim) |
| Venue | phone | ≤30 chars | (no inline error; silent trim) |
| Venue | instagram | ≤40 chars | (no inline error; silent trim) |
| Category | name | 2–40 chars, unique per venue | "Add a category name." / "Use 40 characters or fewer." / "This category already exists." |
| Category | description | ≤200 chars | (no inline error; silent trim) |
| Item | name | 2–80 chars, unique per category | "Add a dish name." / "Use 80 characters or fewer." / "This dish already exists in this category." |
| Item | description | ≤200 chars | (no inline error; silent trim) |
| Item | price | 1–9,999,999 santim (ETB × 100) | "Add a price." / "Use a number like 240 or 240.50." / "Price must be more than 0." / "Price looks too high." |
| Item | photo | JPEG/PNG/WebP, ≤10 MB input, compressed to ≤1600px WebP ~800 KB | "File too large. Maximum 10 MB." / "Unsupported format. Use JPEG, PNG, or WebP." |
| Auth | email | valid email format | "Enter a valid email address." |
| Auth | password | 8–128 chars | "Password must be at least 8 characters." |

### 2.2 Server-Side Validation Errors (toast/banner)

| Action | Error Code | Copy |
|--------|------------|------|
| Create venue | slug taken | "That link name is taken. Try another." |
| Create venue | slug reserved | "That link name is reserved. Try another." |
| Create venue | slug format | "Use lowercase letters, numbers and hyphens only." |
| Publish | no items | "Add at least one dish before publishing." |
| Publish | slug locked | "Your public link can't change after your first publish." |
| Save item | duplicate name | "This dish already exists in this category." |
| Save category | duplicate name | "This category already exists." |
| Upload photo | too large | "File too large. Maximum 10 MB." |
| Upload photo | bad format | "Unsupported format. Use JPEG, PNG, or WebP." |
| Network/5xx | any | "Couldn't save. Check your connection and try again." |
| 401 | any | (save draft → redirect to sign-in) |

---

## 3. Empty States

| Context | Title | Body | Action |
|---------|-------|------|--------|
| No venue (post-auth) | — | — | Auto-route to `/onboarding/step1` |
| No categories (Menu tab) | "Your menu is empty" | "Add your first category to get started." | "Add category" → new category sheet |
| No items in category | "No dishes yet" | "Add your first dish to {category}." | "Add dish" → new item sheet |
| Published menu, no categories | "Your menu is still being prepared." | "Add a dish from your dashboard to see it here." | — |
| Published menu, category with 0 items | (hidden) | Empty categories not rendered on public menu | — |
| Unpublished venue (known slug) | "This menu isn't available right now." | "The restaurant has taken its menu offline. If you're the owner, publish it from your dashboard." | — |
| Unknown slug (404) | "We couldn't find that menu." | "Check the link or scan the QR code again. Ask the restaurant for a fresh code if it still doesn't work." | — |
| QR tab (unpublished) | "Publish your menu first" | "Your QR code points to your public menu. It starts working when you publish." | "Publish menu" / "Preview menu" |

---

## 4. Loading & Error States

| Trigger | UI | Retry |
|---------|-----|-------|
| Page/route load | Skeleton: venue header line, 3 category cards | Inline banner: "Couldn't load. Check your connection and try again." + "Try again" button |
| Save item/category/venue | Button spinner "Saving…" / "Save — goes live" | Toast error + inline retry banner on form |
| Publish | Modal spinner "Publishing…" (min 850ms) | Modal error + "Try again" |
| Unpublish | Modal spinner "Unpublishing…" | Modal error + "Try again" |
| QR generate/download | Button spinner | Toast error |
| Photo upload | Upload button disabled, progress indicator (0–100%) | Inline error + "Try again" |
| 401 on any mutation | Save draft to `sessionStorage` → redirect to `/sign-in?redirect=...` | After re-auth, restore draft and resume |

**Skeleton specifics:**
- Dashboard Hub: greeting line, progress bar, 3 checklist items as skeleton cards.
- Menu list: 3 category skeleton cards.
- Item list: 3 item skeleton rows.
- Public menu: venue hero skeleton, 3 category chips, 3 item skeleton cards.

---

## 5. Unsaved-Changes Handling

| Surface | Dirty Triggers | Guard | Behavior |
|---------|----------------|-------|----------|
| Item editor (new/edit route) | name, description, photo, tags changed | `beforeunload` + back/close confirmation modal | "Discard changes? Your edits to {dish} haven't been saved." → Keep editing / Discard |
| Item editor | price, availability changed | **Never dirty** | Instant save, no guard |
| Item editor | photo upload in progress | Block close | "Upload in progress. Closing will cancel the upload." |
| Category editor (sheet) | name, description | Close confirmation | "Discard changes?" |
| Venue editor (sheet) | any field | Close confirmation | "Discard changes?" |
| Onboarding steps | any field | Back button steps backward (preserves data in state) | No guard — data persists in onboarding state until complete |

**Draft persistence:** Onboarding state held in React state (or `sessionStorage` for page refresh resilience). Item editor draft in `sessionStorage` keyed by `itemId` (cleared on Save/Discard). Account deletion clears every `sessionStorage` draft for that owner before redirecting.

---

## 6. Unpublish / Republish

### 6.1 Unpublish (Settings → Danger zone)

**Entry:** Only when `published_at IS NOT NULL`.
**Modal:**
- Title: "Unpublish your menu?"
- Warning box: ⚠️ "Printed QR codes will stop working."
- Body: "Diners who scan them will see 'Menu unavailable' until you publish again."
- Checkbox (required): "I understand my printed QR codes will stop working."
- CTA: "Keep it live" (secondary) / "Unpublish" (danger, disabled until checkbox checked).
**Action:** Sets `published_at = NULL`, keeps `first_published_at`. Clears `qrDownloaded` in `localStorage`. Toast "Menu unpublished". Funnel event: (none — unpublish is not a funnel milestone).
**Public page:** Branded unavailable page (HTTP 404, `noindex`), shows venue mark but **no venue name**.

### 6.2 Republish

**Path:** Hub → "Publish" (when unpublished) OR Settings → "Publish" (same modal as first publish but **without** permanent-link warning).
**Modal:** Same summary/checklist, CTA "Publish now".
**Action:** Sets `published_at = now()`. `first_published_at` unchanged. Toast "Published — live now". No funnel event (only `first_publish` fires once).

---

## 7. Public 404 / Unavailable Pages

| Scenario | Route | HTTP | `robots` | Title | Body | Shows Venue Name? |
|----------|-------|------|----------|-------|------|-------------------|
| Published, valid slug | `/m/:slug` | 200 | `index, follow` | (venue name) | Full menu | Yes |
| Unpublished, known slug | `/m/:slug` | 404 | `noindex` | "This menu isn't available right now." | "The restaurant has taken its menu offline. If you're the owner, publish it from your dashboard." | **No** |
| Unknown slug | `/m/:slug` | 404 | `noindex` | "We couldn't find that menu." | "Check the link or scan the QR code again. Ask the restaurant for a fresh code if it still doesn't work." | No |
| Deleted venue | `/m/:slug` | 404 | `noindex` | (same as unknown) | (same) | No |

**Shared chrome:** maed mark, "Powered by maed" footer, same palette/fonts.

---

## 8. Feedback Link (WhatsApp Deep Link)

**Entry points:** Dashboard Hub FAB, Settings "Send feedback", Settings "WhatsApp support", Sign-in "message us on WhatsApp", Item editor (future), Public menu (future).

**Modal:** "Tell us what's confusing" → textarea "What happened?" → "Open WhatsApp" (primary) / "Cancel".

**Deep link format:**
```
https://wa.me/<WHATSAPP_NUMBER>?text=
  "Venue:%20{VENUE_NAME}%0A"
  "Slug:%20{SLUG}%0A"
  "Screen:%20{CURRENT_ROUTE}%0A"
  "App:%20maed%20v{APP_VERSION}%0A"
  "Note:%20{USER_NOTE}"
```

**Placeholders (from #12):** WhatsApp number with country code (e.g. `2519xxxxxxxxx`), operator name.
**Fallback note in modal:** "Prefer Telegram or email? Add the support contact before launch."

**No PII:** No user email, no session ID, no IP.

---

## 9. Account Deletion & Manual Recovery

### 9.1 Self-serve account deletion (v1)

**Entry:** Settings → Danger zone → "Delete account" (visible for every signed-in owner, whether draft or published).

**Step 1 — re-authentication**
- Credential account: enter current password.
- Google-only account: "Continue with Google" to re-authenticate.
- Account with both: default to password, with "Use Google instead".
- A session older than the Better Auth `freshAge` (1 day) must re-authenticate. A failed or cancelled re-auth returns to the deletion screen with an inline error and no deletion.

**Step 2 — final confirmation**
- Title: "Delete your account?"
- Body: "This permanently deletes your venue, menu, categories, dishes, photos, and public link. Your printed QR codes will stop working. This can't be undone."
- If published: "Your menu is live right now. Deleting your account takes it offline immediately."
- If the owner only wants to take the menu offline: "Unpublish instead" link opens the unpublish modal; deletion is cancelled.
- Typed confirmation: type `DELETE` to enable the destructive button.
- CTA: "Delete account" (danger, disabled until `DELETE` matches) / "Cancel".
- Loading: "Deleting…", modal cannot close.
- Error: "Couldn't delete your account. Nothing was removed. Try again." (transaction rollback, session kept).
- Success: redirect to `/account-deleted` (public, `noindex`) with "Your account and menu have been deleted."; session cookie cleared.

**Server action contract**
1. Validate session and re-authenticate.
2. Load venue and collect `logo_url`, `cover_url`, item `photo_url` values.
3. One DB transaction:
   - Insert the venue slug into `retired_slug` (see 9.2).
   - Delete venue (cascades categories/items; `venue.owner_id` is `RESTRICT`, so venue first).
   - Delete sessions/accounts explicitly if FKs do not cascade; delete user row last.
   - `funnel_event.venue_id` and `funnel_event.user_id` become `NULL` via `ON DELETE SET NULL`; history is kept.
4. Commit.
5. Best-effort `del()` each Blob URL; log failures; orphaned blobs accepted.
6. `updateTag('venue:' + venueId)` so `/m/[slug]` is a 404 immediately.
7. Clear session cookie; redirect `/account-deleted`.

**No grace period in v1.** Deletion is immediate and irreversible. A grace period needs a `deleted_at` tombstone and a cleanup job; defer unless the user asks for it. Re-auth + typed `DELETE` is the safety mechanism.

**Scope amendment:** This supersedes the "manual deletion by email" clause in #2 and the "Account deletion stays operator-manual" note in #9. The initial migration must add `retired_slug` (9.2). Record both when closing #10.

### 9.2 Slug retirement (printed-QR permanence)

A printed QR encodes `/m/<slug>` forever. If a deleted venue's slug were reused, an old QR would resolve to a different restaurant. Therefore:

- Add `retired_slug` (`slug varchar(40) primary key`, `retired_at timestamptz not null default now()`).
- On account deletion, insert the venue slug into `retired_slug` in the same transaction as the venue delete.
- Slug availability checks and venue create/update actions reject any slug present in `retired_slug` with "That link name is unavailable. Try another."
- The public menu treats a retired slug as unknown → branded 404 (no venue name).
- This is a small addition to the #9 schema; the initial migration includes it. No data backfill needed.

### 9.3 Operator-manual recovery (unchanged)

| Scenario | Recovery Path |
|----------|---------------|
| Forgotten password (email/password user) | Operator resets `account.password` via `hashPassword()` in DB, or uses `auth.api.setPassword` if signed in as user. Sessions survive unless revoked. |
| Forgotten password (Google-only user) | Sign in with Google (no password needed). If they want a password later: Settings → "Set a password". |
| Locked/lost account | Operator helps via WhatsApp; no password reset exists. |
| Duplicate account (email/password + Google) | Operator merges: reassign `venue.owner_id` to surviving user, delete duplicate user. |
| Deleted account | Irreversible. Operator cannot restore. The retired slug stays retired. |

**No admin UI in v1.** Operator actions are DB/script-level. Feedback WhatsApp deep link is the entry point.

---

## 10. Minimal Funnel Events

Exactly four server-side events. Written async (never blocks user action). Exclude demo venue (`slug = 'demo'`).

| Event | Trigger | Payload |
|-------|---------|---------|
| `signup_complete` | Better Auth user creation succeeds (exclude demo user) | `{ user_id, email, method: "google\|email", utm_source?, utm_medium?, utm_campaign?, utm_content?, utm_term? }` |
| `venue_created` | Venue row inserted | `{ venue_id, user_id, slug, utm_* }` |
| `first_publish` | `first_published_at` first set (only once) | `{ venue_id, user_id, categories, items, utm_* }` |
| `qr_download` | QR asset generated/downloaded | `{ venue_id, user_id, format: "A6\|SVG\|PNG", utm_* }` |

**UTM attribution:** On landing page, parse `utm_source/medium/campaign/content/term` from URL → store in cookie `maed_utm` (30 days, `SameSite=Lax`, `Secure` in prod). Include in all funnel event payloads if present.

**No other product events** in v1. Landing views, public menu views, QR scans → Vercel Analytics. Account deletion is **not** a funnel event; log only to server logs/Sentry without PII.

**Funnel table:** `funnel_event` (bigserial PK, event_type text, venue_id uuid nullable, user_id text nullable, metadata jsonb, created_at timestamptz). Indexes on `(event_type, created_at)`, `(venue_id, created_at)`, `(user_id, created_at)`.

---

## 11. Appendix: Copy Strings (Single Source of Truth)

### 11.1 Validation Errors
```ts
export const validationCopy = {
  venueName: {
    required: "Add your restaurant name.",
    min: "Use at least 2 characters.",
    max: "Keep it under 60 characters.",
  },
  slug: {
    required: "Choose a link name.",
    min: "Use at least 3 characters.",
    max: "Use 40 characters or fewer.",
    format: "Use lowercase letters, numbers and hyphens only.",
    hyphen: "Don't start or end with a hyphen.",
    reserved: "That link name is reserved. Try another.",
    taken: "That link name is taken. Try another.",
  },
  categoryName: {
    required: "Add a category name.",
    max: "Use 40 characters or fewer.",
    duplicate: "This category already exists.",
  },
  itemName: {
    required: "Add a dish name.",
    max: "Use 80 characters or fewer.",
    duplicate: "This dish already exists in this category.",
  },
  price: {
    required: "Add a price.",
    format: "Use a number like 240 or 240.50.",
    min: "Price must be more than 0.",
    max: "Price looks too high.",
  },
  photo: {
    size: "File too large. Maximum 10 MB.",
    format: "Unsupported format. Use JPEG, PNG, or WebP.",
  },
  auth: {
    email: "Enter a valid email address.",
    passwordMin: "Password must be at least 8 characters.",
    duplicate: "An account with this email already exists. Sign in instead.",
    googleBlocked: "This email is already registered with a password. Sign in with your password, or message us on WhatsApp if you're locked out.",
    wrongMethod: "Email or password is incorrect. If you signed up with Google, use Continue with Google.",
  },
};
```

### 11.2 Empty States
```ts
export const emptyCopy = {
  noCategories: {
    title: "Your menu is empty",
    body: "Add your first category to get started.",
    action: "Add category",
  },
  noItems: (categoryName: string) => ({
    title: "No dishes yet",
    body: `Add your first dish to ${categoryName}.`,
    action: "Add dish",
  }),
  publicEmpty: {
    title: "Your menu is still being prepared.",
    body: "Add a dish from your dashboard to see it here.",
  },
  publicUnavailable: {
    title: "This menu isn't available right now.",
    body: "The restaurant has taken its menu offline. If you're the owner, publish it from your dashboard.",
  },
  public404: {
    title: "We couldn't find that menu.",
    body: "Check the link or scan the QR code again. Ask the restaurant for a fresh code if it still doesn't work.",
  },
  qrLocked: {
    title: "Publish your menu first",
    body: "Your QR code points to your public menu. It starts working when you publish.",
    primaryAction: "Publish menu",
    secondaryAction: "Preview menu",
  },
};
```

### 11.3 Publish / Unpublish
```ts
export const publishCopy = {
  gate: "Add at least one dish before publishing.",
  modal: {
    title: "Publish your menu?",
    subtitle: "Your link and QR start working immediately.",
    checklist: [
      "Diners can open your menu",
      "Your QR code starts working",
      "Future edits save instantly",
    ],
    permanentWarning: "Your link is permanent after publishing because printed QR codes point to it. You can still edit your menu anytime.",
    ctaPrimary: "Publish now",
    ctaSecondary: "Not yet",
    loading: "Publishing…",
    error: "Couldn't publish. Check your connection and try again.",
  },
  success: {
    title: "You're live.",
    subtitle: "Your menu is now visible at",
    ctaQr: "Get your QR code",
    ctaPreview: "View your menu",
    ctaBack: "Back to dashboard",
  },
  unpublish: {
    title: "Unpublish your menu?",
    subtitle: "This takes your menu offline.",
    warning: "Printed QR codes will stop working.",
    body: "Diners who scan them will see 'Menu unavailable' until you publish again.",
    ack: "I understand my printed QR codes will stop working.",
    ctaKeep: "Keep it live",
    ctaUnpublish: "Unpublish",
    loading: "Unpublishing…",
    toast: "Menu unpublished",
  },
  republishToast: "Published — live now",
};
```

### 11.4 QR
```ts
export const qrCopy = {
  formats: ["A6 card", "SVG", "PNG"],
  instruction: [
    "Open your phone camera.",
    "Point it at the QR on this screen.",
    "Check your menu opens.",
  ],
  permanence: "Printed QR codes are permanent. If you unpublish, they stop working.",
  printTip: "Ask for 300dpi on thick matte paper. The A6 card is sized for a table tent.",
  prototypeNote: "Prototype QR graphic — the production build will generate a scannable code.",
};
```

### 11.5 Feedback
```ts
export const feedbackCopy = {
  modal: {
    title: "Tell us what's confusing",
    subtitle: "We read every message during the pilot.",
    placeholder: "Tell us what you were trying to do.",
    note: "We'll include your venue and the screen you were on so we can find the issue faster.",
    cta: "Open WhatsApp",
    fallback: "Prefer Telegram or email? Add the support contact before launch.",
  },
  card: {
    title: "Something confusing?",
    body: "Tell us on WhatsApp — we'll fix it.",
  },
  signInNote: "No password reset yet. If you're locked out, message us on WhatsApp.",
};
```

### 11.6 Auth
```ts
export const authCopy = {
  googlePrimary: "Continue with Google",
  orDivider: "or",
  emailPassword: "Continue with email",
  signupTitle: "Create free menu",
  signinTitle: "Sign in",
  passwordPlaceholder: "At least 8 characters",
  terms: "I agree to the terms and privacy policy.",
  noReset: "No password reset yet. If you're locked out, message us on WhatsApp.",
  changePassword: "Change password",
  setPassword: "Set a password",
};
```

### 11.7 Account deletion
```ts
export const deleteAccountCopy = {
  entry: "Delete account",
  reauth: {
    passwordTitle: "Confirm your password",
    passwordLabel: "Current password",
    googleTitle: "Confirm with Google",
    googleBody: "Continue with Google to confirm it's you.",
    error: "We couldn't confirm it's you. Try again.",
  },
  confirm: {
    title: "Delete your account?",
    body: "This permanently deletes your venue, menu, categories, dishes, photos, and public link. Your printed QR codes will stop working. This can't be undone.",
    liveWarning: "Your menu is live right now. Deleting your account takes it offline immediately.",
    unpublishInstead: "Only want to take your menu offline? Unpublish instead.",
    typeInstruction: "Type DELETE to confirm.",
    cta: "Delete account",
    cancel: "Cancel",
    loading: "Deleting…",
    error: "Couldn't delete your account. Nothing was removed. Try again.",
  },
  deletedPage: {
    title: "Your account has been deleted.",
    body: "Your venue, menu, photos, and public link are gone. Printed QR codes for this menu no longer work.",
    cta: "Back to maed",
  },
  slugRetired: "That link name is unavailable. Try another.",
};
```

---

## 12. Open Questions for #11 / #12 / #13

| # | Question | Blocking |
|---|----------|----------|
| 1 | WhatsApp number (with country code), Telegram handle, contact email, operator name for footer/terms | #12 → feedback deep link, legal copy |
| 2 | Pilot restaurant display name, Amharic name, address, phone, Instagram, logo, cover, full menu data | #12 → seeding, demo content |
| 3 | PDF QR card needed for print shop? (fallback: browser print-to-PDF) | #15 |
| 4 | Final mark/favicon geometry | #17 |
| 5 | Reorder UI for categories/items (deferred to post-v1 per schema contract) | #13 |

---

## 13. Approval Checklist

- [ ] Route map matches prototype shells (Tabs, onboarding steps, item route)
- [ ] Validation rules & copy match schema contract (#9) and prototype
- [ ] Empty states cover all 5 contexts (no venue, no categories, no items, unpublished, 404)
- [ ] Loading/error states specified for every async action
- [ ] Unsaved-changes guards only on item editor (not price/availability)
- [ ] Unpublish gated behind Danger zone + acknowledgement checkbox
- [ ] Public 404/unavailable pages: HTTP 404, `noindex`, no venue name on unavailable
- [ ] WhatsApp deep link format documented with placeholders for #12
- [ ] Self-serve deletion documented (re-auth, typed `DELETE`, one transaction, `/account-deleted`)
- [ ] Deleted slugs retired so printed QR codes never resolve to a different venue (`retired_slug`)
- [ ] Operator-manual recovery documented for passwords, locked accounts, and duplicate accounts
- [ ] Exactly four funnel events with payloads + UTM cookie attribution
- [ ] Copy strings extracted as single source of truth

---

**Next on approval:** Link this document from #10, post resolution comment, close #10, append decision pointer to map #1. #11 (marketing/legal) unblocked.