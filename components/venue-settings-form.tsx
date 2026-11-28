"use client";

import { useState } from "react";
import { updateVenueAction } from "@/app/onboarding/actions";
import { onboardingCopy, slugCopy, venueNameCopy } from "@/lib/copy";
import {
  normalizeSlug,
  normalizeVenueName,
  validateSlug,
  validateVenueName,
} from "@/lib/slug";

type VenueSettingsFormProps = {
  initialName: string;
  initialSlug: string;
  slugLocked: boolean;
};

const inputClass =
  "mt-1 block w-full rounded-lg border border-[var(--maed-line,#d8cdc0)] bg-white px-3 py-2.5 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--maed-accent,#8a4b2a)] disabled:bg-[var(--maed-soft,#f5eee6)]";

export function VenueSettingsForm({
  initialName,
  initialSlug,
  slugLocked,
}: VenueSettingsFormProps) {
  const [name, setName] = useState(initialName);
  const [slug, setSlug] = useState(initialSlug);
  const [banner, setBanner] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBanner(null);
    setSaved(false);
    setPending(true);
    try {
      const result = await updateVenueAction({ name, slug });
      if (!result.ok) {
        setBanner(result.error);
        return;
      }
      setSlug(result.slug);
      setSaved(true);
    } catch {
      setBanner(slugCopy.locked);
    } finally {
      setPending(false);
    }
  }

  const nameIssue = validateVenueName(normalizeVenueName(name));
  const slugIssue = validateSlug(normalizeSlug(slug));
  const slugChanged = normalizeSlug(slug) !== initialSlug;
  const canSubmit =
    nameIssue === null &&
    slugIssue === null &&
    (!slugLocked || !slugChanged) &&
    !pending;

  return (
    <section
      aria-labelledby="venue-details-title"
      className="rounded-2xl border border-[var(--maed-line,#d8cdc0)] bg-white p-5"
    >
      <h2 id="venue-details-title" className="text-sm font-semibold uppercase tracking-wide text-[var(--maed-muted,#6b5f56)]">
        Venue details
      </h2>

      {banner && (
        <p role="alert" className="mt-4 rounded-lg bg-[var(--maed-danger-bg,#fff1ef)] px-3 py-2.5 text-sm text-[var(--maed-danger,#8a2b1f)]">
          {banner}
        </p>
      )}
      {saved && (
        <p role="status" className="mt-4 text-sm text-[var(--maed-success,#2f6b3c)]">
          Saved.
        </p>
      )}

      <form onSubmit={(event) => void handleSubmit(event)} className="mt-4 space-y-5">
        <div>
          <label htmlFor="settings-name" className="block text-sm font-medium">
            {onboardingCopy.venueNameLabel}
          </label>
          <input
            id="settings-name"
            type="text"
            required
            maxLength={60}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={inputClass}
          />
          {nameIssue && name.length > 0 && (
            <p className="mt-1 text-sm text-[var(--maed-danger,#8a2b1f)]">
              {venueNameCopy[nameIssue]}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="settings-slug" className="block text-sm font-medium">
            {onboardingCopy.slugLabel}
          </label>
          <input
            id="settings-slug"
            type="text"
            required
            maxLength={40}
            value={slug}
            onChange={(event) => {
              setSlug(event.target.value);
              setSaved(false);
            }}
            disabled={slugLocked}
            className={inputClass}
          />
          {slugIssue && slug.length > 0 && (
            <p className="mt-1 text-sm text-[var(--maed-danger,#8a2b1f)]">
              {slugCopy[slugIssue]}
            </p>
          )}
          <p className="mt-1 text-xs text-[var(--maed-muted,#6b5f56)]">
            {slugLocked ? slugCopy.locked : onboardingCopy.slugHelper}
          </p>
        </div>

        <button
          type="submit"
          disabled={!canSubmit}
          className="rounded-lg bg-[var(--maed-accent,#8a4b2a)] px-5 py-3 text-sm font-medium text-white disabled:opacity-50"
        >
          {pending ? onboardingCopy.checking : "Save changes"}
        </button>
      </form>
    </section>
  );
}
