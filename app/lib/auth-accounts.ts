import "server-only";

import { eq } from "drizzle-orm";
import db from "@/app/db";
import { account } from "@/app/db/schema";

export type SignInMethods = {
  hasPassword: boolean;
  hasGoogle: boolean;
};

/**
 * The deletion flow offers the methods the owner can actually use. Accounts
 * with both default to password and keep Google as an alternative.
 */
export async function getSignInMethods(userId: string): Promise<SignInMethods> {
  const rows = await db
    .select({ providerId: account.providerId, password: account.password })
    .from(account)
    .where(eq(account.userId, userId));

  return {
    hasPassword: rows.some(
      (row) => row.providerId === "credential" && Boolean(row.password),
    ),
    hasGoogle: rows.some((row) => row.providerId === "google"),
  };
}
