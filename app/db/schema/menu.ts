import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { venue } from "./venue";

/**
 * The fixed v1 tag vocabulary. Display labels live in the app:
 * vegetarian → Vegetarian, vegan → Vegan, fasting → Fasting, spicy → Spicy,
 * gluten_free → Gluten-free.
 */
export const itemTagEnum = pgEnum("item_tag", [
  "vegetarian",
  "vegan",
  "fasting",
  "spicy",
  "gluten_free",
]);

export type ItemTagValue = (typeof itemTagEnum.enumValues)[number];

/**
 * Categories belong directly to the venue. Names are unique within a venue.
 * Sort order is a dense integer maintained by the app.
 */
export const category = pgTable(
  "category",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    venueId: uuid("venue_id")
      .notNull()
      .references(() => venue.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    /**
     * Dense 0..n-1 position within the venue; the app renumbers siblings on
     * reorder. The database only enforces `>= 0`.
     */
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

/**
 * Tags are a fixed enum array on the item, not a join table: they are always
 * read with the item, replaced atomically on save, and never filtered in v1.
 * Names are unique within a category.
 */
export const item = pgTable(
  "item",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => category.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    /** Price in santim (ETB × 100); currency is fixed to ETB in v1. */
    priceSantim: integer("price_santim").notNull(),
    photoUrl: text("photo_url"),
    isAvailable: boolean("is_available").default(true).notNull(),
    tags: itemTagEnum("tags").array().notNull().default(sql`'{}'::item_tag[]`),
    /**
     * Dense 0..n-1 position within the category; the app renumbers siblings
     * on reorder. The database only enforces `>= 0`.
     */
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

export type Category = typeof category.$inferSelect;
export type NewCategory = typeof category.$inferInsert;
export type Item = typeof item.$inferSelect;
export type NewItem = typeof item.$inferInsert;
