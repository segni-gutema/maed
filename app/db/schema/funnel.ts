import {
  bigserial,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";
import { venue } from "./venue";

/**
 * Server-known product milestones only. Page views and QR scans stay in Vercel
 * Analytics because the public menu is cached. `event_type` is text validated
 * by the app, so adding an event does not need a database migration.
 */
export const FUNNEL_EVENT_TYPES = [
  "signup_complete",
  "venue_created",
  "first_publish",
  "qr_download",
] as const;

export type FunnelEventType = (typeof FUNNEL_EVENT_TYPES)[number];

/**
 * Nullable refs keep history when a venue or account is deleted.
 */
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

export type FunnelEvent = typeof funnelEvent.$inferSelect;
export type NewFunnelEvent = typeof funnelEvent.$inferInsert;
