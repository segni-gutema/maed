/**
 * V1 data model — proposed contract for issue #9.
 *
 * This file is the exact Drizzle schema proposed for the free pilot. It is
 * deliberately outside app/db/schema until the contract is approved, so it
 * cannot be picked up by drizzle.config.ts or applied by accident.
 *
 * Final app layout after approval:
 *   app/db/schema/auth-schema.ts  — existing Better Auth tables + rateLimit
 *   app/db/schema/venue.ts        — venue
 *   app/db/schema/menu.ts         — category, item, itemTag enum
 *   app/db/schema/funnel.ts       — funnelEvent
 *   app/db/schema/index.ts        — re-exports everything for the client
 *
 * The `rateLimit` table is shown here next to the domain tables for review;
 * it belongs with the Better Auth tables in the final split.
 */
import { sql } from "drizzle-orm";
import { relations } from "drizzle-orm/_relations";
import {
  bigint,
  bigserial,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { user } from "../../app/db/schema/auth-schema";

/* ──────────────────────────────────────────────────────────────
   Fixed item tags

   The enum is the fixed v1 vocabulary. Display labels are app-side:
     vegetarian → Vegetarian
     vegan      → Vegan
     fasting    → Fasting
     spicy      → Spicy
     gluten_free → Gluten-free
   ────────────────────────────────────────────────────────────── */

export const itemTagEnum = pgEnum("item_tag", [
  "vegetarian",
  "vegan",
  "fasting",
  "spicy",
  "gluten_free",
]);

export type ItemTagValue = (typeof itemTagEnum.enumValues)[number];

/* ──────────────────────────────────────────────────────────────
   Venue

   One account owns one venue in v1. `owner_id` is the primary owner;
   teams arrive later as an additive `venue_member` table. Account
   deletion is operator-manual in v1, so RESTRICT prevents an accidental
   menu deletion. No separate `menu` table: the venue is the menu.
   ────────────────────────────────────────────────────────────── */

export const venue = pgTable(
  "venue",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    slug: varchar("slug", { length: 40 }).notNull(),
    logoUrl: text("logo_url"),
    coverUrl: text("cover_url"),
    address: text("address"),
    phone: text("phone"),
    instagram: text("instagram"),
    /** Current publish state: null = not publicly visible. */
    publishedAt: timestamp("published_at", { withTimezone: true }),
    /** Set once on first publish; never cleared. Drives the slug lock. */
    firstPublishedAt: timestamp("first_published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("venue_slug_unique").on(table.slug),
    index("venue_owner_idx").on(table.ownerId),
    check(
      "venue_slug_format_check",
      sql`${table.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND char_length(${table.slug}) BETWEEN 3 AND 40`,
    ),
  ],
);

/* ──────────────────────────────────────────────────────────────
   Category

   Categories belong directly to the venue. Names are unique within a
   venue (the owner explicitly asked to keep name uniqueness). Position
   is a dense integer maintained by the app on reorder.
   ────────────────────────────────────────────────────────────── */

export const category = pgTable(
  "category",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    venueId: uuid("venue_id")
      .notNull()
      .references(() => venue.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("category_venue_name_unique").on(table.venueId, table.name),
    index("category_venue_sort_idx").on(table.venueId, table.sortOrder),
    check("category_sort_order_check", sql`${table.sortOrder} >= 0`),
  ],
);

/* ──────────────────────────────────────────────────────────────
   Item

   Tags are a fixed enum array on the item, not a join table: tags are
   always read with the item, replaced atomically on save, and there is
   no tag filtering in v1. Names are unique within a category.
   ────────────────────────────────────────────────────────────── */

export const item = pgTable(
  "item",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => category.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    priceSantim: integer("price_santim").notNull(),
    photoUrl: text("photo_url"),
    isAvailable: boolean("is_available").default(true).notNull(),
    tags: itemTagEnum("tags").array().notNull().default(sql`'{}'::item_tag[]`),
    sortOrder: integer("sort_order").default(0).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex("item_category_name_unique").on(table.categoryId, table.name),
    index("item_category_sort_idx").on(table.categoryId, table.sortOrder),
    check("item_price_check", sql`${table.priceSantim} BETWEEN 1 AND 9999999`),
    check("item_sort_order_check", sql`${table.sortOrder} >= 0`),
  ],
);

/* ──────────────────────────────────────────────────────────────
   Funnel events

   Server-known product milestones only. Page views and QR scans stay in
   Vercel Analytics because the public menu is cached. `event_type` is
   text validated by the app, so adding a new event does not need a DB
   migration. Nullable refs keep history when a venue or account is
   deleted.
   ────────────────────────────────────────────────────────────── */

export type FunnelEventType =
  | "signup_complete"
  | "venue_created"
  | "first_publish"
  | "qr_download";

export const funnelEvent = pgTable(
  "funnel_event",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    eventType: text("event_type").$type<FunnelEventType>().notNull(),
    venueId: uuid("venue_id").references(() => venue.id, {
      onDelete: "set null",
    }),
    userId: text("user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("funnel_event_created_idx").on(table.createdAt),
    index("funnel_event_type_created_idx").on(
      table.eventType,
      table.createdAt,
    ),
    index("funnel_event_venue_created_idx").on(
      table.venueId,
      table.createdAt,
    ),
    index("funnel_event_user_created_idx").on(table.userId, table.createdAt),
  ],
);

/* ──────────────────────────────────────────────────────────────
   Better Auth rate limiting

   Required by `rateLimit: { storage: "database" }` in app/lib/auth.ts.
   In the final split this table lives in auth-schema.ts. Better Auth
   generates the `id`; `key` is unique; `last_request` is epoch ms.
   ────────────────────────────────────────────────────────────── */

export const rateLimit = pgTable(
  "rate_limit",
  {
    id: text("id").primaryKey(),
    key: text("key").notNull().unique(),
    count: integer("count").notNull(),
    lastRequest: bigint("last_request", { mode: "number" }).notNull(),
  },
  (table) => [index("rate_limit_last_request_idx").on(table.lastRequest)],
);

/* ──────────────────────────────────────────────────────────────
   Relations

   `userRelations` already exists in auth-schema.ts. Do not define it
   again: these relations are intentionally one-sided from the domain
   side. Query a venue by `owner_id` rather than expecting `user.venues`.
   ────────────────────────────────────────────────────────────── */

export const venueRelations = relations(venue, ({ one, many }) => ({
  owner: one(user, {
    fields: [venue.ownerId],
    references: [user.id],
  }),
  categories: many(category),
  funnelEvents: many(funnelEvent),
}));

export const categoryRelations = relations(category, ({ one, many }) => ({
  venue: one(venue, {
    fields: [category.venueId],
    references: [venue.id],
  }),
  items: many(item),
}));

export const itemRelations = relations(item, ({ one }) => ({
  category: one(category, {
    fields: [item.categoryId],
    references: [category.id],
  }),
}));

export const funnelEventRelations = relations(funnelEvent, ({ one }) => ({
  venue: one(venue, {
    fields: [funnelEvent.venueId],
    references: [venue.id],
  }),
  user: one(user, {
    fields: [funnelEvent.userId],
    references: [user.id],
  }),
}));

/* ──────────────────────────────────────────────────────────────
   Type exports
   ────────────────────────────────────────────────────────────── */

export type Venue = typeof venue.$inferSelect;
export type NewVenue = typeof venue.$inferInsert;
export type Category = typeof category.$inferSelect;
export type NewCategory = typeof category.$inferInsert;
export type Item = typeof item.$inferSelect;
export type NewItem = typeof item.$inferInsert;
export type FunnelEvent = typeof funnelEvent.$inferSelect;
export type NewFunnelEvent = typeof funnelEvent.$inferInsert;
export type RateLimit = typeof rateLimit.$inferSelect;
export type NewRateLimit = typeof rateLimit.$inferInsert;
