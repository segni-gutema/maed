import "server-only";

import { and, eq, isNotNull } from "drizzle-orm";
import db from "@/app/db";
import { account } from "@/app/db/schema";

/**
 * True when the user has a credential password. Google-only accounts have no
 * credential row with a password, so Settings offers "Set a password" instead.
 */
export async function hasCredentialPassword(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: account.id })
    .from(account)
    .where(
      and(
        eq(account.userId, userId),
        eq(account.providerId, "credential"),
        isNotNull(account.password),
      ),
    )
    .limit(1);
  return Boolean(row);
}
