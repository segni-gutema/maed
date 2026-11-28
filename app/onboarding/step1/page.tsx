import type { Metadata } from "next";
import { OnboardingStep1Form } from "@/components/onboarding-step1-form";

export const metadata: Metadata = {
  title: "Your restaurant | maed",
};

export default function OnboardingStep1Page() {
  return <OnboardingStep1Form />;
}
