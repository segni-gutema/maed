import { getSession, getOwnedVenue } from "@/app/lib/guards";
import { redirect } from "next/navigation";
import { OnboardingStep2Form } from "@/components/onboarding-step2-form";

/**
 * Onboarding step 2: branding and contact. Reachable only after step 1 has
 * created the venue (no venue → back to step 1). Unlike step 1 it does not
 * redirect to the dashboard once a venue exists, so the wizard can continue
 * through step 3.
 */
export const instant = false;

export default async function OnboardingStep2Page() {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const owned = await getOwnedVenue(session.user.id);
  if (!owned) redirect("/onboarding/step1");
  return (
    <OnboardingStep2Form
      initial={{
        logoUrl: owned.logoUrl,
        coverUrl: owned.coverUrl,
        address: owned.address ?? "",
        phone: owned.phone ?? "",
        instagram: owned.instagram ?? "",
      }}
    />
  );
}
