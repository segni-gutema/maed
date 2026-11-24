# V1 data model and schema contract

**Ticket:** [#9 Exact data model and schema contract](https://github.com/segni-gutema/maed/issues/9)
**Status:** proposed — awaiting explicit user approval. No migration has been added to the repo or applied to a database.
**Exact schema:** [`v1-schema.ts`](./v1-schema.ts)

This contract resolves the schema questions in #9 against the [V1 scope contract](https://github.com/segni-gutema/maed/issues/2), the [auth research](https://github.com/segni-gutema/maed/issues/4), the [Drizzle/Neon workflow](https://github.com/segni-gutema/maed/issues/6), and the [brand/menu](https://github.com/segni-gutema/maed/issues/7) and [dashboard](https://github.com/segni-gutema/maed/issues/8) prototypes.

---

## Decisions

| # | Area | Decision |
|---|---|---|
| 1 | Menu entity | **No separate `menu` table.** The venue is the menu; `category.venue_id` points at the venue. A future multi-menu model is additive (create `menu`, backfill one row per venue, add `category.menu_id`). |
| 2 | Ownership | **`venue.owner_id` → `user.id`** (text FK), one owner per venue, `ON DELETE RESTRICT`. No membership table in v1. Future teams add a `venue_member` table without changing existing venues. Account deletion stays operator-manual; `RESTRICT` prevents accidental menu loss. |
| 3 | IDs | **Domain tables use `uuid` PKs with `defaultRandom()`.** `funnel_event` uses `bigserial`. Better Auth IDs stay `text`; `venue.owner_id` and `funnel_event.user_id` are text. |
| 4 | Publish state | **`published_at` is the current state** (null = not publicly visible) and **`first_published_at` is immutable** (set once, never cleared). Unpublishing clears `published_at` but keeps `first_published_at`. The slug lock is enforced in the single venue-update server action, not a DB trigger. |
| 5 | Slug | **`varchar(40)` + CHECK** for 3–40 chars and `^[a-z0-9]+(-[a-z0-9]+)*$`; global unique index. Reserved route words live in an app constant (`lib/reserved-slugs.ts`), not a table. No DB trigger. `demo` is reserved for the seeded demo venue. |
| 6 | Tags | **Fixed Postgres enum + `item.tags item_tag[]` array.** No `item_tag` join table and no `tag` table. Tags are always read with the item, replaced atomically on save, and not filtered in v1. Enum values: `vegetarian`, `vegan`, `fasting`, `spicy`, `gluten_free` (UI label `Gluten-free`). |
| 7 | Funnel events | **Server-known milestones only:** `signup_complete`, `venue_created`, `first_publish`, `qr_download`. `event_type` is text validated by the app, so adding an event does not need a migration. Nullable `venue_id`/`user_id` with `ON DELETE SET NULL` keep history. No `session_id` in v1. Landing/public-menu views and QR scans stay in Vercel Analytics. |
| 8 | Sort order | **Dense integers `0..n-1`** on `category` (within venue) and `item` (within category). On reorder, the app renumbers all siblings in one transaction. No fractional ranks, no unique position constraint (avoids swap conflicts). |
| 9 | Photos | **URL-only:** `venue.logo_url`, `venue.cover_url`, `item.photo_url`. No alt/dimension columns; alt text is derived from the venue/item name at render time and layout uses a fixed aspect ratio. Blob cleanup is best-effort after the DB write; orphaned blobs are accepted. |
| 10 | Updated timestamp | **`venue.updated_at` is the public “updated” timestamp.** Every venue/category/item/tag/photo mutation bumps it via `touchVenue(venueId)` in the same transaction. `MAX(updated_at)` across tables is not used (deleting the newest row would make the menu look older). |
| 11 | Names, deletes, price | **Category names are unique within a venue; item names are unique within a category.** Venue names are not unique; the slug is the public unique key. Category delete cascades items; venue delete cascades categories/items; funnel events keep history; owner FK is `RESTRICT`. `price_santim` CHECK is `1..9,999,999`; `sort_order` CHECK is `>= 0`. |
| 12 | First migration | **One migration named `initial_schema`**, containing Better Auth tables (including `rate_limit`) plus all domain tables. No data seeds in migrations. `drizzle-kit` uses `DATABASE_URL_UNPOOLED ?? DATABASE_URL`; the app uses the pooled `DATABASE_URL`. Not generated in this ticket. |
| 13 | Demo data | **Dedicated demo data in dev and prod**, never the owner’s real restaurant. A dedicated demo user owns a published venue at `/m/demo`. An idempotent `db:seed:demo` script creates/resets it; run once in production after migrations, not on every deploy. No demo photos in the first seed (gradient placeholders). No funnel events are seeded for the demo; filter `/m/demo` out of pilot analytics. |

---

## Entity relationships

```
user 1 ───── * venue 1 ───── * category 1 ───── * item
  │                  │
  │                  └───── * funnel_event
  └──────────────────────── * funnel_event

rate_limit (standalone, Better Auth)
```

No `menu` table, no `item_tag` table, no `reserved_slug` table.

---

## Table contracts

The exact Drizzle definitions are in [`v1-schema.ts`](./v1-schema.ts). This section records the contract the implementation must preserve.

### `venue`

| Column | Type | Null/default | Notes |
|---|---|---|---|
| `id` | `uuid` | PK, `gen_random_uuid()` | |
| `owner_id` | `text` | NOT NULL | FK → `user.id`, `ON DELETE RESTRICT` |
| `name` | `text` | NOT NULL | not globally unique |
| `slug` | `varchar(40)` | NOT NULL | global unique index; CHECK format/length |
| `logo_url` | `text` | nullable | Blob URL |
| `cover_url` | `text` | nullable | Blob URL |
| `address` | `text` | nullable | |
| `phone` | `text` | nullable | |
| `instagram` | `text` | nullable | handle or URL |
| `published_at` | `timestamptz` | nullable | current publish state |
| `first_published_at` | `timestamptz` | nullable | set once; never cleared |
| `created_at` | `timestamptz` | NOT NULL, `now()` | |
| `updated_at` | `timestamptz` | NOT NULL, `now()` | public “updated” timestamp |

Indexes/constraints:

- `venue_slug_unique` — unique on `slug`.
- `venue_owner_idx` — `owner_id`.
- `venue_slug_format_check` — `slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(slug) BETWEEN 3 AND 40`.
- No `venue_published_idx`; there is no public browse/list page that would use it.

### `category`

| Column | Type | Null/default | Notes |
|---|---|---|---|
| `id` | `uuid` | PK, `gen_random_uuid()` | |
| `venue_id` | `uuid` | NOT NULL | FK → `venue.id`, `ON DELETE CASCADE` |
| `name` | `text` | NOT NULL | unique within venue |
| `description` | `text` | nullable | |
| `sort_order` | `integer` | NOT NULL, default `0` | dense position; CHECK `>= 0` |
| `created_at` | `timestamptz` | NOT NULL, `now()` | |
| `updated_at` | `timestamptz` | NOT NULL, `now()` | internal; public timestamp is `venue.updated_at` |

Indexes/constraints:

- `category_venue_name_unique` — unique `(venue_id, name)`.
- `category_venue_sort_idx` — `(venue_id, sort_order)`.
- `category_sort_order_check` — `sort_order >= 0`.

### `item`

| Column | Type | Null/default | Notes |
|---|---|---|---|
| `id` | `uuid` | PK, `gen_random_uuid()` | |
| `category_id` | `uuid` | NOT NULL | FK → `category.id`, `ON DELETE CASCADE` |
| `name` | `text` | NOT NULL | unique within category |
| `description` | `text` | nullable | |
| `price_santim` | `integer` | NOT NULL | ETB × 100; CHECK `1..9,999,999` |
| `photo_url` | `text` | nullable | Blob URL |
| `is_available` | `boolean` | NOT NULL, default `true` | |
| `tags` | `item_tag[]` | NOT NULL, default `'{}'` | fixed enum array |
| `sort_order` | `integer` | NOT NULL, default `0` | dense position; CHECK `>= 0` |
| `created_at` | `timestamptz` | NOT NULL, `now()` | |
| `updated_at` | `timestamptz` | NOT NULL, `now()` | internal; public timestamp is `venue.updated_at` |

Indexes/constraints:

- `item_category_name_unique` — unique `(category_id, name)`.
- `item_category_sort_idx` — `(category_id, sort_order)`.
- `item_price_check` — `price_santim BETWEEN 1 AND 9999999`.
- `item_sort_order_check` — `sort_order >= 0`.
- No GIN index on `tags`; there is no tag filtering in v1.

### `funnel_event`

| Column | Type | Null/default | Notes |
|---|---|---|---|
| `id` | `bigserial` | PK | high-volume event log |
| `event_type` | `text` | NOT NULL | app-validated union |
| `venue_id` | `uuid` | nullable | FK → `venue.id`, `ON DELETE SET NULL` |
| `user_id` | `text` | nullable | FK → `user.id`, `ON DELETE SET NULL` |
| `metadata` | `jsonb` | nullable | no PII; referrer/UTM if needed |
| `created_at` | `timestamptz` | NOT NULL, `now()` | |

Indexes:

- `funnel_event_created_idx` — `(created_at)`.
- `funnel_event_type_created_idx` — `(event_type, created_at)`.
- `funnel_event_venue_created_idx` — `(venue_id, created_at)`.
- `funnel_event_user_created_idx` — `(user_id, created_at)`.

Event catalog:

| Event | Written when | Notes |
|---|---|---|
| `signup_complete` | Better Auth user creation succeeds | do not write for the seeded demo user |
| `venue_created` | venue row is created | |
| `first_publish` | `first_published_at` is first set | only the first publish |
| `qr_download` | a QR asset is generated/downloaded | best-effort |

Landing-page views, public-menu views, and QR scans are **not** rows in this table. They are Vercel Analytics page views. The pilot QR-scan count is views of `/m/[slug]` excluding `/m/demo`.

### `rate_limit` (Better Auth)

| Column | Type | Null/default | Notes |
|---|---|---|---|
| `id` | `text` | PK | generated by Better Auth |
| `key` | `text` | NOT NULL, unique | rate-limit key |
| `count` | `integer` | NOT NULL | |
| `last_request` | `bigint` | NOT NULL | epoch milliseconds |

Index: `rate_limit_last_request_idx` — `(last_request)` for Better Auth’s expired-row cleanup.

This table is added to `auth-schema.ts` in the final split. `app/lib/auth.ts` enables `rateLimit: { enabled: true, storage: "database", ... }` per the auth research.

### Better Auth tables

`user`, `session`, `account`, and `verification` stay as Better Auth generates them (text IDs, `timestamp` without time zone). Only `rate_limit` is added. Do not redefine `userRelations`; the domain relations are one-sided from `venue`/`funnel_event` to `user`.

---

## Invariants and app responsibilities

### Slug and publish lock

- Normalize input to lowercase, trim, and validate the same regex/length as the DB.
- Reject reserved words from `lib/reserved-slugs.ts` before insert/update. The DB does not store the reserved list.
- On create, `published_at` and `first_published_at` are null.
- First publish sets both timestamps in one transaction.
- Unpublish sets `published_at = null`; `first_published_at` is untouched.
- The single venue-update action loads the current row and rejects a slug change when `first_published_at IS NOT NULL`:

```ts
if (venue.firstPublishedAt && input.slug !== venue.slug) {
  return { error: "Your public link can't change after your first publish." };
}
```

- The dashboard disables the slug field after first publish, but the server action is the source of truth. No DB trigger in v1; add one only if a second writer appears.

### Tags

- Allowed values come from the enum; the app normalizes to enum order and removes duplicates before save.
- Display mapping: `vegetarian → Vegetarian`, `vegan → Vegan`, `fasting → Fasting`, `spicy → Spicy`, `gluten_free → Gluten-free`.
- Adding a tag later is `ALTER TYPE item_tag ADD VALUE ...`; removing a tag needs a data migration.

### Sort order

- New category/item: append with `max(sort_order) + 1` (or `0` for the first).
- Reorder: renumber the affected siblings to `0..n-1` in one transaction.
- Public menu orders by `sort_order`, then `id` as a deterministic tiebreaker. No unique position constraint; the app is the only writer.

### Names

- Trim and collapse whitespace before save.
- Category names are unique within a venue; item names are unique within a category. Uniqueness is case-sensitive.
- Duplicates across categories are allowed. Within the same parent, return a friendly “name already exists” error.
- Venue names are not unique.

### Prices

- Store integer santim (ETB × 100). Currency is fixed ETB; no currency column.
- Display `price_santim / 100`, dropping `.00` for whole birr.
- CHECK range `1..9,999,999` santim.

### Photos and Blob cleanup

- Store only public Blob URLs. Alt text is derived at render time (`item.name`, `venue.name`); dimensions are handled by CSS aspect ratio.
- On replace/delete/venue delete, call `del()` on old Blob URLs after the DB write; log failures and accept orphans.
- No `photo_alt`, `photo_width`, or `photo_height` columns in v1.

### Public “updated” timestamp and cache

- `venue.updated_at` is the single public timestamp. `touchVenue(venueId)` sets it on any category/item/tag/photo/venue content change, in the same transaction.
- After a mutation, invalidate the public menu cache with the same tag/key used by the page (for example `updateTag('venue:' + venueId)`), per the Next.js 16 research.

### Deletes and account deletion

- Category delete cascades items; venue delete cascades categories/items; Blob cleanup is best-effort.
- Funnel events keep history via `SET NULL`; they are not cascaded with the venue.
- `venue.owner_id` is `RESTRICT`. Account deletion is operator-manual in v1. If self-serve deletion is enabled later, the action must delete/reassign the venue first and show a clear warning.

### Funnel writes

- Log events server-side. Never block the user’s action on an analytics insert; log and continue on failure.
- `signup_complete` excludes the seeded demo user.
- Do not write page-view/scan rows from the cached public menu. Vercel Analytics is the source for those.
- Pilot queries exclude the demo venue (slug `demo` / its fixed id).

---

## First migration and wiring

Not generated in this ticket. The implementation ticket will:

1. Move the domain tables into `app/db/schema/{venue,menu,funnel}.ts` and add `rateLimit` to `auth-schema.ts`.
2. Add `app/db/schema/index.ts` re-exporting auth + domain; `app/db/index.ts` imports the full schema for relational queries. `app/lib/auth.ts` imports `auth-schema` (including `rateLimit`).
3. Run `drizzle-kit generate --name initial_schema` → `drizzle/<timestamp>_initial_schema/` with `migration.sql` + `snapshot.json` (rc.6 folder layout, no journal).
4. Commit the migration folder; apply with `drizzle-kit migrate` using `DATABASE_URL_UNPOOLED`.
5. Change `drizzle.config.ts` to `url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL`. The app runtime keeps `DATABASE_URL` (pooled) and the `pg` pool with `attachDatabasePool` per #6.
6. No data seeds in the migration.

A throwaway `drizzle-kit generate` was run under `/tmp/opencode/schema-probe` during review to validate the schema (all auth + domain tables, enum array default, CHECKs, FKs). It was not added to the repo and not applied.

---

## Demo seed

`db:seed:demo` is idempotent and safe in dev and prod:

- Fixed demo user id and email (`demo@maed.local`), no `account` row, so it cannot sign in.
- Fixed demo venue id, slug `demo`, name “Maed Demo Kitchen”, published (`published_at` and `first_published_at` set).
- 4 categories, ~12 items, tags, santim prices. No photos in the first seed; the public menu uses gradient placeholders.
- On re-run, reset the demo categories/items to the known content and bump `venue.updated_at`.
- Abort if `demo` or the demo email exists with a different owner/id; never touch the pilot venue or owner’s data.
- Run once in production after the first migration. Do not run on every deploy.
- No funnel events are seeded. The demo user is not counted as a signup. Filter `/m/demo` out of pilot analytics.

The marketing “live demo” links to `/m/demo` in both dev and prod.

---

## Deferred

- Teams/membership (`venue_member`), multiple menus, menu variants.
- Tag filtering/GIN index, tag metadata.
- Photo alt/dimension columns, automatic Blob garbage collection.
- `reserved_slug` table, DB slug-lock trigger.
- Self-serve account deletion, funnel page-view/scan rows.
- Demo photos, `is_demo` flag (slug identifies the demo).
