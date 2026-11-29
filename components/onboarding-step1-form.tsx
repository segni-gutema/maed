"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createVenueAction } from "@/app/onboarding/actions";
import { onboardingCopy, slugCopy, venueNameCopy } from "@/lib/copy";
import {
  normalizeSlug,
  slugify,
  validateSlug,
  validateVenueName,
} from "@/lib/slug";

type SlugState = {
  status: "idle" | "checking" | "available" | "reserved" | "taken" | "retired" | "invalid";
  message: string;
};

const IDLE: SlugState = { status: "idle", message: "" };
const CHECKING: SlugState = { status: "checking", message: onboardingCopy.checking };

const inputClass =
  "mt-1 block w-full rounded-lg border border-[var(--maed-line,#d8cdc0)] bg-white px-3 py-2.5 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--maed-accent,#8a4b2a)]";

export function OnboardingStep1Form() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugState, setSlugState] = useState<SlugState>(IDLE);
  const [banner, setBanner] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSuggestion = useRef("");

  useEffect(
    () => () => {
      if (debounce.current) clearTimeout(debounce.current);
    },
    [],
  );

  function handleNameChange(value: string) {
    setName(value);
    const suggestion = slugify(value);
    if (suggestion && (!slug || slug === lastSuggestion.current)) {
      setSlug(suggestion);
      lastSuggestion.current = suggestion;
      setSlugState(IDLE);
      if (debounce.current) clearTimeout(debounce.current);
    }
  }

  function handleSlugChange(value: string) {
    setSlug(value);
    setSlugState(IDLE);
    setBanner(null);
    if (debounce.current) clearTimeout(debounce.current);
  }

  async function runCheck(value: string) {
    const localIssue = validateSlug(value);
    if (localIssue) {
      setSlugState({ status: "invalid", message: slugCopy[localIssue] });
      return;
    }

    try {
      const response = await fetch(
        `/api/slug/check?slug=${encodeURIComponent(normalizeSlug(value))}`,
        { cache: "no-store" },
      );
      const result = (await response.json()) as SlugState;
      setSlugState(result);
    } catch {
      setSlugState({ status: "invalid", message: slugCopy.taken });
    }
  }

  function handleSlugBlur() {
    if (debounce.current) clearTimeout(debounce.current);
    setSlugState(CHECKING);
    debounce.current = setTimeout(() => {
      void runCheck(slug);
    }, 300);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBanner(null);
    setPending(true);

    try {
      const result = await createVenueAction({ name, slug });
      if (!result.ok) {
        setBanner(result.error);
        if (result.field === "slug") {
          setSlugState({
            status: "invalid",
            message: result.error,
          });
        }
        return;
      }
      router.push("/onboarding/step2");
      router.refresh();
    } catch {
      setBanner(slugCopy.taken);
    } finally {
      setPending(false);
    }
  }

  const nameIssue = validateVenueName(name);
  const canSubmit =
    nameIssue === null &&
    validateSlug(slug) === null &&
    slugState.status === "available";

  return (
    <main className="container-narrow flex flex-1 flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-xl rounded-2xl border border-[var(--maed-line,#d8cdc0)] bg-white p-6 shadow-sm sm:p-8">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold sm:text-3xl">
          {onboardingCopy.step1Title}
        </h1>
        <p className="mt-2 text-sm text-[var(--maed-muted,#6b5f56)]">
          {onboardingCopy.step1Lede}
        </p>

        {banner && (
          <div
            role="alert"
            className="mt-5 rounded-lg bg-[var(--maed-danger-bg,#fff1ef)] px-3 py-2.5 text-sm text-[var(--maed-danger,#8a2b1f)]"
          >
            {banner}
          </div>
        )}

        <form onSubmit={(event) => void handleSubmit(event)} className="mt-8 space-y-6">
          <div>
            <label htmlFor="venue-name" className="block text-sm font-medium">
              {onboardingCopy.venueNameLabel}
            </label>
            <input
              id="venue-name"
              type="text"
              required
              maxLength={60}
              value={name}
              onChange={(event) => handleNameChange(event.target.value)}
              className={inputClass}
            />
            {nameIssue && name.length > 0 && (
              <p className="mt-1 text-sm text-[var(--maed-danger,#8a2b1f)]">
                {venueNameCopy[nameIssue]}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="venue-slug" className="block text-sm font-medium">
              {onboardingCopy.slugLabel}
            </label>
            <input
              id="venue-slug"
              type="text"
              required
              maxLength={40}
              value={slug}
              onChange={(event) => handleSlugChange(event.target.value)}
              onBlur={handleSlugBlur}
              placeholder={onboardingCopy.slugPlaceholder}
              className={inputClass}
            />
            <p className="mt-1 text-xs text-[var(--maed-muted,#6b5f56)]">
              {onboardingCopy.slugHelper}
            </p>
            {!slugify(name) && name.length > 0 && (
              <p className="mt-1 text-xs text-[var(--maed-muted,#6b5f56)]">
                {onboardingCopy.nonLatinHelper}
              </p>
            )}
            {slugState.message && (
              <p
                aria-live="polite"
                className={`mt-2 text-sm ${
                  slugState.status === "available"
                    ? "text-[var(--maed-success,#2f6b3c)]"
                    : "text-[var(--maed-danger,#8a2b1f)]"
                }`}
              >
                {slugState.status === "checking" && (
                  <span className="mr-1 inline-block size-3 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden="true" />
                )}
                {slugState.message}
              </p>
            )}
            <p className="mt-3 text-xs text-[var(--maed-muted,#6b5f56)]">
              {onboardingCopy.slugLockNote}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link href="/" className="text-sm underline">
              {onboardingCopy.back}
            </Link>
            <button
              type="submit"
              disabled={!canSubmit || pending}
              className="ml-auto rounded-lg bg-[var(--maed-accent,#8a4b2a)] px-5 py-3 text-sm font-medium text-white disabled:opacity-50"
            >
              {pending ? onboardingCopy.checking : onboardingCopy.continue}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
