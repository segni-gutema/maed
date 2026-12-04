import { sql } from "drizzle-orm";
import {
  check,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

/**
 * One owner has one venue in v1. `owner_id` is text because Better Auth owns
 * the user IDs. RESTRICT prevents an accidental menu deletion when the user
 * row is removed, so account deletion deletes the venue first (see ADR 0003).
 */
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
    /** Set once on first publish; never cleared. Enforced by a DB trigger. */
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

/**
 * A permanent tombstone for a deleted venue's public link. The slug is
 * inserted in the same transaction as the venue deletion so a printed QR code
 * can never resolve to a different restaurant.
 */
export const retiredSlug = pgTable("retired_slug", {
  slug: varchar("slug", { length: 40 }).primaryKey(),
  retiredAt: timestamp("retired_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export type Venue = typeof venue.$inferSelect;
export type NewVenue = typeof venue.$inferInsert;
export type RetiredSlug = typeof retiredSlug.$inferSelect;
export type NewRetiredSlug = typeof retiredSlug.$inferInsert;
