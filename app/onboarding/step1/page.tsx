import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingStep1Form } from "@/components/onboarding-step1-form";
import { requireOnboarding } from "@/app/lib/guards";

// Step 1 is the gate: once a venue exists the wizard is not re-enterable and
// the owner lands on the dashboard.
export const metadata: Metadata = {
  title: "Your restaurant | maed",
};

export default async function OnboardingStep1Page() {
  await requireOnboarding();
  return <OnboardingStep1Form />;
}
