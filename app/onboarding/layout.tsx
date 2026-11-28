import type { ReactNode } from "react";
import { requireOnboarding } from "@/app/lib/guards";

// The guard reads the session at request time and blocks on its redirect.
export const instant = false;

export default async function OnboardingLayout({ children }: { children: ReactNode }) {
  await requireOnboarding("/onboarding/step1");
  return children;
}
