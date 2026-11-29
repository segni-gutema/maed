import type { ReactNode } from "react";
import { requireSession } from "@/app/lib/guards";

// Every onboarding step requires a signed-in owner. Step-level guards handle
// the venue-existence rules (step 1 is the gate; steps 2-3 continue the
// wizard once the venue exists).
export const instant = false;

export default async function OnboardingLayout({ children }: { children: ReactNode }) {
  await requireSession("/onboarding/step1");
  return children;
}
