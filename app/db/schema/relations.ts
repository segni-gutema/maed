import { defineRelations } from "drizzle-orm";
import { account, rateLimit, session, user, verification } from "./auth-schema";
import { funnelEvent } from "./funnel";
import { category, item } from "./menu";
import { retiredSlug, venue } from "./venue";

/**
 * Relational Queries v2 definitions for the full schema. Domain relations are
 * intentionally one-sided from the domain side: query a venue by `owner_id`
 * rather than expecting `user.venues`.
 */
export const relations = defineRelations(
  {
    user,
    session,
    account,
    verification,
    rateLimit,
    venue,
    retiredSlug,
    category,
    item,
    funnelEvent,
  },
  (r) => ({
    venue: {
      owner: r.one.user({
        from: r.venue.ownerId,
        to: r.user.id,
        optional: false,
      }),
      categories: r.many.category({
        from: r.venue.id,
        to: r.category.venueId,
      }),
    },
    category: {
      venue: r.one.venue({
        from: r.category.venueId,
        to: r.venue.id,
        optional: false,
      }),
      items: r.many.item({
        from: r.category.id,
        to: r.item.categoryId,
      }),
    },
    item: {
      category: r.one.category({
        from: r.item.categoryId,
        to: r.category.id,
        optional: false,
      }),
    },
    funnelEvent: {
      venue: r.one.venue({
        from: r.funnelEvent.venueId,
        to: r.venue.id,
      }),
      user: r.one.user({
        from: r.funnelEvent.userId,
        to: r.user.id,
      }),
    },
  }),
);
