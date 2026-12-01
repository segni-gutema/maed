import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import db from "@/app/db";
import { category } from "@/app/db/schema";
import { getOwnedVenue, getSession } from "@/app/lib/guards";
import { OnboardingStep3Form } from "@/components/onboarding-step3-form";

/**
 * Onboarding step 3: the first category and item. It continues onboarding
 * after step 2, and an owner who already has categories belongs on the
 * dashboard instead.
 */
export const instant = false;

export const metadata: Metadata = {
  title: "Your first dish | maed",
};

export default async function OnboardingStep3Page() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const owned = await getOwnedVenue(session.user.id);
  if (!owned) redirect("/onboarding/step1");

  const [existing] = await db
    .select({ id: category.id })
    .from(category)
    .where(eq(category.venueId, owned.id))
    .limit(1);
  if (existing) redirect("/dashboard");

  return <OnboardingStep3Form />;
}
