import { Client, type QueryResultRow } from "pg";
import { testDatabaseUrl } from "./env";

export async function withDb<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: testDatabaseUrl() });

  try {
    await client.connect();
    return await fn(client);
  } finally {
    await client.end().catch(() => {});
  }
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  values: unknown[] = [],
): Promise<T[]> {
  return withDb(async (client) => {
    const result = await client.query<T>(text, values);
    return result.rows;
  });
}

/**
 * Clears every table the app owns. Tests that do not need a clean slate should
 * prefer a unique owner and slug; this helper is for tests that assert on
 * global state such as retired slugs or funnel totals.
 */
export async function resetDatabase(): Promise<void> {
  await withDb((client) =>
    client.query(
      `truncate table
        "funnel_event",
        "item",
        "category",
        "venue",
        "retired_slug",
        "session",
        "account",
        "verification",
        "rate_limit",
        "user"
      restart identity cascade`,
    ),
  );
}

export type VenueRow = {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  published_at: Date | null;
  first_published_at: Date | null;
  updated_at: Date;
};

export async function getVenueBySlug(slug: string): Promise<VenueRow | null> {
  const rows = await query<VenueRow>(
    `select id, owner_id, name, slug, published_at, first_published_at, updated_at
       from "venue"
      where slug = $1`,
    [slug],
  );

  return rows[0] ?? null;
}

export type PublishState = {
  publishedAt: Date | null;
  firstPublishedAt: Date | null;
};

export async function getPublishState(
  slug: string,
): Promise<PublishState | null> {
  const venue = await getVenueBySlug(slug);

  if (!venue) {
    return null;
  }

  return {
    publishedAt: venue.published_at,
    firstPublishedAt: venue.first_published_at,
  };
}

export type FunnelEventRow = {
  id: number;
  event_type: string;
  venue_id: string | null;
  user_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: Date;
};

export type FunnelEventFilter = {
  venueId?: string;
  userId?: string;
  eventType?: string;
};

export async function getFunnelEvents(
  filter: FunnelEventFilter = {},
): Promise<FunnelEventRow[]> {
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (filter.venueId) {
    values.push(filter.venueId);
    conditions.push(`venue_id = $${values.length}`);
  }

  if (filter.userId) {
    values.push(filter.userId);
    conditions.push(`user_id = $${values.length}`);
  }

  if (filter.eventType) {
    values.push(filter.eventType);
    conditions.push(`event_type = $${values.length}`);
  }

  const where = conditions.length > 0 ? `where ${conditions.join(" and ")}` : "";

  return query<FunnelEventRow>(
    `select id, event_type, venue_id, user_id, metadata, created_at
       from "funnel_event"
       ${where}
      order by id`,
    values,
  );
}

export type RetiredSlugRow = {
  slug: string;
  retired_at: Date;
};

export async function getRetiredSlug(
  slug: string,
): Promise<RetiredSlugRow | null> {
  const rows = await query<RetiredSlugRow>(
    `select slug, retired_at from "retired_slug" where slug = $1`,
    [slug],
  );

  return rows[0] ?? null;
}

export async function countItemsForVenue(venueId: string): Promise<number> {
  const rows = await query<{ count: string }>(
    `select count(*)::text as count
       from "item" i
       join "category" c on c.id = i.category_id
      where c.venue_id = $1`,
    [venueId],
  );

  return Number(rows[0]?.count ?? 0);
}
