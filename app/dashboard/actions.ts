"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/app/lib/auth";
import { requireDashboard } from "@/app/lib/guards";

/** The real session and venue checks live here, not in the optimistic proxy. */
export async function signOutAction(): Promise<void> {
  await requireDashboard();
  await auth.api.signOut({ headers: await headers() });
  redirect("/sign-in");
}
