import { createHmac, randomBytes, randomUUID } from "node:crypto";
import type { BrowserContext } from "@playwright/test";
import { query, withDb } from "./db";
import { authSecret, e2eBaseUrl } from "./env";
import { uniqueSlug } from "./slug";

export const SESSION_COOKIE_NAME = "better-auth.session_token";

export type TestOwner = {
  id: string;
  name: string;
  email: string;
  sessionToken: string;
  sessionCookie: {
    name: string;
    value: string;
  };
};

export type CreateOwnerInput = {
  name?: string;
  email?: string;
};

/**
 * Seeds a Better Auth user and a live session row. The cookie value matches
 * Better Auth's signed-cookie format, so `signInAs` needs no login round-trip.
 */
export async function createOwner(
  input: CreateOwnerInput = {},
): Promise<TestOwner> {
  const id = randomUUID();
  const name = input.name ?? "E2E Owner";
  const email = input.email ?? `e2e-${id}@example.test`;
  const sessionToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

  await withDb(async (client) => {
    await client.query("begin");

    try {
      await client.query(
        `insert into "user" (id, name, email, email_verified)
         values ($1, $2, $3, true)`,
        [id, name, email],
      );
      await client.query(
        `insert into "session" (id, token, expires_at, user_id, created_at, updated_at)
         values ($1, $2, $3, $4, now(), now())`,
        [randomUUID(), sessionToken, expiresAt, id],
      );
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    }
  });

  return {
    id,
    name,
    email,
    sessionToken,
    sessionCookie: {
      name: SESSION_COOKIE_NAME,
      value: signSessionToken(sessionToken),
    },
  };
}

export function signSessionToken(token: string): string {
  const signature = createHmac("sha256", authSecret())
    .update(token)
    .digest("base64");

  return encodeURIComponent(`${token}.${signature}`);
}

export type TestVenue = {
  id: string;
  slug: string;
};

export type CreateVenueInput = {
  ownerId: string;
  name?: string;
  slug?: string;
  published?: boolean;
};

export async function createVenue(
  input: CreateVenueInput,
): Promise<TestVenue> {
  const id = randomUUID();
  const slug = input.slug ?? uniqueSlug();
  const name = input.name ?? "E2E Kitchen";
  const publishedAt = input.published ? new Date() : null;

  await query(
    `insert into "venue" (id, owner_id, name, slug, published_at, first_published_at)
     values ($1, $2, $3, $4, $5, $6)`,
    [id, input.ownerId, name, slug, publishedAt, publishedAt],
  );

  return { id, slug };
}

export type CreateOwnerWithVenueInput = {
  owner?: CreateOwnerInput;
  venue?: Omit<CreateVenueInput, "ownerId">;
};

export async function createOwnerWithVenue(
  input: CreateOwnerWithVenueInput = {},
): Promise<{ owner: TestOwner; venue: TestVenue }> {
  const owner = await createOwner(input.owner);
  const venue = await createVenue({ ...input.venue, ownerId: owner.id });

  return { owner, venue };
}

/**
 * Adds the seeded session cookie to a Playwright context. Call before the
 * first navigation so the proxy and dashboard layout see the session.
 */
export async function signInAs(
  context: BrowserContext,
  owner: TestOwner,
): Promise<void> {
  await context.addCookies([
    {
      name: owner.sessionCookie.name,
      value: owner.sessionCookie.value,
      url: e2eBaseUrl(),
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
}
