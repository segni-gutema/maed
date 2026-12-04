import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import db from "@/app/db";
import { rateLimit } from "@/app/db/schema";
import {
  PASSWORD_REAUTH_MAX_FAILURES,
  PASSWORD_REAUTH_WINDOW_MS,
} from "./reauth-throttle-config";

/**
 * Password re-authentication before account deletion is a sensitive operation,
 * so repeated failures are throttled per user. The counter lives in the same
 * database-backed `rate_limit` table Better Auth uses, under a distinct key,
 * so the limit survives multiple server instances.
 */

function throttleKey(userId: string): string {
  return `account-deletion-password:${userId}`;
}

export async function isPasswordReauthThrottled(
  userId: string,
  now: number = Date.now(),
): Promise<boolean> {
  const [row] = await db
    .select({ count: rateLimit.count, lastRequest: rateLimit.lastRequest })
    .from(rateLimit)
    .where(eq(rateLimit.key, throttleKey(userId)))
    .limit(1);

  if (!row) return false;
  if (now - row.lastRequest >= PASSWORD_REAUTH_WINDOW_MS) return false;

  return row.count >= PASSWORD_REAUTH_MAX_FAILURES;
}

export async function recordPasswordReauthFailure(
  userId: string,
  now: number = Date.now(),
): Promise<void> {
  const resetBefore = now - PASSWORD_REAUTH_WINDOW_MS;

  await db
    .insert(rateLimit)
    .values({
      id: randomUUID(),
      key: throttleKey(userId),
      count: 1,
      lastRequest: now,
    })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql<number>`case when ${rateLimit.lastRequest} <= ${resetBefore} then 1 else ${rateLimit.count} + 1 end`,
        lastRequest: now,
      },
    });
}

export async function clearPasswordReauthFailures(
  userId: string,
): Promise<void> {
  await db.delete(rateLimit).where(eq(rateLimit.key, throttleKey(userId)));
}
