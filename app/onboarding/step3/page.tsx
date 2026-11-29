import Link from "next/link";
import { onboardingCopy } from "@/lib/copy";

/**
 * Onboarding step 3 placeholder. Real step 3 (first category + item) is
 * ticket #28, which is blocked by this one. Until then, reaching step 3
 * marks onboarding as done and offers a path to the dashboard. Skip never
 * uploads or creates blobs.
 */
export default function OnboardingStep3Page() {
  return (
    <main className="container-narrow flex flex-1 flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-xl rounded-2xl border border-[var(--maed-line,#d8cdc0)] bg-white p-6 shadow-sm sm:p-8">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold sm:text-3xl">
          Onboarding complete
        </h1>
        <p className="mt-2 text-sm text-[var(--maed-muted,#6b5f56)]">
          Your venue details are saved. Add categories and dishes from your
          dashboard.
        </p>
        <Link
          href="/dashboard"
          className="mt-8 inline-block rounded-lg bg-[var(--maed-accent,#8a4b2a)] px-5 py-3 text-sm font-medium text-white"
        >
          Go to dashboard
        </Link>
      </div>
    </main>
  );
}
