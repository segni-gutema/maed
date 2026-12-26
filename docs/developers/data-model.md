# Data model

`app/db/schema/` is the source of truth for tables and constraints, and `drizzle/` is the source of truth for applied migrations. This guide explains the entities, ownership, and invariants; it intentionally does not mirror every column.

## Entity overview

```mermaid
erDiagram
  user ||--o{ session : has
  user ||--o{ account : signs_in_with
  user ||--o| venue : owns
  venue ||--o{ category : contains
  category ||--o{ item : contains
  venue ||--o{ funnel_event : records
  user ||--o{ funnel_event : records

  user {
    text id PK
    text email
    text name
  }
  venue {
    uuid id PK
    text owner_id FK
    varchar slug
    timestamptz published_at
    timestamptz first_published_at
    timestamptz updated_at
  }
  category {
    uuid id PK
    uuid venue_id FK
    text name
    int sort_order
  }
  item {
    uuid id PK
    uuid category_id FK
    text name
    int price_santim
    boolean is_available
    item_tag_array tags
    int sort_order
  }
  retired_slug {
    varchar slug PK
    timestamptz retired_at
  }
  funnel_event {
    bigserial id PK
    text event_type
    uuid venue_id FK
    text user_id FK
    jsonb metadata
    timestamptz created_at
  }
```

Better Auth also owns `session`, `account`, `verification`, and `rate_limit` in `app/db/schema/auth-schema.ts`. `funnel_event` references auth/domain rows only loosely so history survives deletion.

## Ownership and invariants

### Auth tables and the Owner

- **Owner** is product language for the person signed in; the auth record is a Better Auth **User** attached to one or more **Account** credentials (email/password and/or Google). Use "User"/"Account" only when discussing auth or data records.
- One Owner has one **Venue** in v1. This is enforced by application guards/actions and the "one venue" queries; `venue_owner_idx` is an index, not a unique constraint, so actions must keep honoring the invariant.
- `venue.owner_id` references `user.id` with `ON DELETE RESTRICT` so accidentally deleting a user cannot cascade away a venue; **Account deletion** explicitly deletes the venue first (see [ADR 0003](../adr/0003-irreversible-account-deletion.md)).
- Sessions: 30-day expiry, update age/fresh age of 1 day, and database-backed rate limits (see `app/lib/auth.ts`).

### Venue and Menu

- The **Venue** is the **Menu**. There is no separate menu entity; categories belong directly to a venue and items belong to categories ([ADR 0002](../adr/0002-venue-is-menu.md)).
- Venue fields include name, unique slug, logo/cover URLs, contact/branding fields (`address`, `phone`, `instagram`), `published_at`, `first_published_at`, and timestamps.
- `published_at` null means not publicly visible (**Unpublished** draft or unpublished); non-null means **Published**.
- `first_published_at` is set once on **First publish** and never cleared. A database trigger (`venue_first_published_at_immutable`) rejects any attempt to change it once non-null. It locks the slug and records first-publish history.

### Category

- Belongs to one **Venue**; deleting the venue cascades to its categories.
- `name` is unique within a venue at the database level (`category_venue_name_unique`); application actions also reject case-insensitive duplicates (`lower(name)`).
- `description` is optional; app normalization trims and caps it.
- `sort_order` is a dense `0..n-1` position within the venue, append-only in v1 (no reorder UI). The database enforces only `sort_order >= 0`; new rows use `nextSortOrder` (`lib/sort-order.ts`). `renumberDense` exists for a future reorder feature.

### Item

- Belongs to one **Category**; deleting a category cascades to its items.
- `name` is unique within a category (`item_category_name_unique`) and checked by actions.
- `price_santim` is an integer number of **Santim** (ETB × 100), constrained by the database to `1..9,999,999`. Helpers in `lib/item.ts` parse input and `app/lib/public-menu/format.ts` formats prices without redundant trailing zeros. Currency is fixed to ETB in v1.
- `tags` is a fixed `item_tag[]` enum array: `vegetarian`, `vegan`, `fasting`, `spicy`, `gluten_free`. Display labels live in the app: Vegetarian, Vegan, Fasting, Spicy, Gluten-free. It is an enum array rather than a join table because tags are always read with the item, replaced atomically, and never filtered in v1.
- `is_available` defaults true. Availability off shows **Sold out** and stays visible on the **Public menu**; it is not deleted or hidden.
- `photo_url` is the optional **Item photo**.
- `sort_order` is a dense append-only position within the category, matching category ordering.
- Description is optional and silently normalized/truncated by app helpers rather than rejected.

### Updated timestamp and public visibility

- The **Venue** has one public **Updated timestamp** (`venue.updated_at`). Every venue, category, item, tag, or photo mutation must call `touchVenue(venueId, tx)` in the same transaction as the write; it throws if the venue does not exist.
- The cached public menu key includes the venue revision derived from `updated_at`; a cache tag alone is not the only invalidation mechanism. Direct updates/seed reruns that bump `updated_at` therefore refresh the public cache.
- Only published venues are visible at `/m/<slug>`. Categories with no items are filtered out by `visibleCategories`; a published venue with no visible items renders the **Published but empty** state.
- Slugs that are missing, unknown, or **Retired** resolve as unknown; unpublished venues resolve as unavailable. Both return 404 without exposing the venue name.

### Slug lifecycle and retirement

- A **Slug** is unique (`venue_slug_unique`), matches `^[a-z0-9]+(-[a-z0-9]+)*$`, and is 3–40 characters (`venue_slug_format_check`).
- **Reserved slugs** live in `lib/reserved-slugs.ts` (routes, ops words, and route-like names) and are rejected by validation.
- `retired_slug` is a permanent tombstone: `slug` is the primary key, inserted in the same transaction as venue deletion. `lookupSlug` rejects retired slugs and the public gate treats them as unknown. The seed refuses to create the demo venue if `demo` is retired.
- Slugs are editable only before **First publish**. After first publish, actions reject slug changes; the disabled field is not the guard.
- See [ADR 0001](../adr/0001-slug-permanence.md).

### Funnel events

- `funnel_event` stores only the four approved milestones (`FUNNEL_EVENT_TYPES`): `signup_complete`, `venue_created`, `first_publish`, `qr_download`.
- `venue_id` and `user_id` are nullable and use `ON DELETE SET NULL`, keeping pilot history after a venue/account is deleted.
- `metadata` is JSONB restricted by `lib/funnel-metadata.ts` to approved fields: auth `method`, `slug`, `format`, `category_count`, `item_count`, and five `utm_*` fields. Email addresses are never accepted.
- Indexes support time, time-by-type, venue-by-time, and user-by-time queries. Writes are best-effort and scheduled after the response; they never block user actions.
- Page views and QR scans are deliberately not stored here; they live in Vercel Analytics. The demo venue is excluded from pilot metrics.

### Account deletion

**Account deletion** is immediate and irreversible; there is no soft delete, grace period, tombstone row for the owner, or restore path ([ADR 0003](../adr/0003-irreversible-account-deletion.md)). The action in `app/dashboard/settings/delete-account-actions.ts`:

1. Requires a dashboard session, valid re-auth proof cookie (password or fresh Google evidence), and the confirmation text `DELETE`.
2. In one transaction: inserts the venue slug into `retired_slug` (`onConflictDoNothing`), deletes the venue (categories/items cascade; funnel events get `venue_id = null`), explicitly deletes the owner's sessions, accounts, and user row.
3. After commit, removes logo/cover/item-photo blobs best-effort, revalidates the public venue cache, clears the proof cookie and auth cookies, and lands on `/account-deleted`.

## Migrations and schema changes

- Schema files are re-exported from `app/db/schema/index.ts`; relations live in `app/db/schema/relations.ts` and are intentionally one-sided from the domain side (query a venue by `owner_id`, not `user.venues`).
- Change the schema, run `pnpm db:generate`, review the generated SQL under `drizzle/`, commit the migration, then apply with `pnpm db:migrate` and verify with `pnpm db:check`.
- Migrations include hand-reviewed database constraints/triggers (such as `venue_first_published_at_immutable`); preserve them when generating new migrations.
- The E2E runner resets its disposable test database, applies committed migrations, and never touches production.
