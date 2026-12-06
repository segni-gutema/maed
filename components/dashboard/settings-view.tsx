"use client";

import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type ReactNode,
  type SetStateAction,
} from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  ChevronRight,
  Eye,
  ExternalLink,
  ImagePlus,
  Loader2,
  Lock,
  LogOut,
  MessageCircle,
  Pencil,
  Phone,
  QrCode,
  Rocket,
  Trash2,
  User,
} from "lucide-react";
import { signOutAction } from "@/app/dashboard/actions";
import {
  publishVenueAction,
  unpublishVenueAction,
} from "@/app/dashboard/publish-actions";
import {
  completeGoogleDeletionReauthAction,
  deleteAccountAction,
  startGoogleDeletionReauthAction,
  verifyDeletionPasswordAction,
} from "@/app/dashboard/settings/delete-account-actions";
import {
  changePasswordAction,
  setPasswordAction,
  updateVenueSettingsAction,
  type VenueSettingsField,
} from "@/app/dashboard/settings/actions";
import { authClient } from "@/app/lib/auth-client";
import { GOOGLE_REAUTH_AUTHORIZATION_PARAMS } from "@/lib/google-reauth-params";
import { clearAllItemDrafts } from "@/lib/item-draft";
import {
  authCopy,
  deleteAccountCopy,
  itemCopy,
  homeCopy,
  onboardingCopy,
  publishCopy,
  settingsCopy,
  slugCopy,
  venueNameCopy,
} from "@/lib/copy";
import {
  compressImageFile,
  uploadImageFile,
  validateImageFile,
} from "@/lib/image";
import {
  normalizeInstagram,
  passwordIssue,
  type PasswordIssue,
  type PasswordMode,
} from "@/lib/settings";
import {
  normalizeSlug,
  normalizeVenueName,
  validateSlug,
  validateVenueName,
} from "@/lib/slug";
import { menuSummary } from "@/lib/category";
import { DashboardToast } from "./flash-toast";
import { FeedbackSheet } from "./feedback-sheet";

export type SettingsVenue = {
  name: string;
  slug: string;
  logoUrl: string | null;
  coverUrl: string | null;
  address: string | null;
  phone: string | null;
  instagram: string | null;
  published: boolean;
  slugLocked: boolean;
};

type Props = {
  venue: SettingsVenue;
  email: string;
  hasPassword: boolean;
  hasGoogle: boolean;
  deletionVerified: boolean;
  googleReauth: boolean;
  googleReauthError: boolean;
  publicUrl: string;
  categories: number;
  items: number;
};

type Sheet = "venue" | "password" | "unpublish" | "republish" | "feedback" | null;

type DeleteEntry = {
  start: "reauth" | "confirm" | "google";
  error?: string;
};

const inputClass =
  "min-h-12 w-full rounded-xl border-[1.5px] border-[var(--maed-border-strong)] bg-[var(--maed-surface)] px-3.5 py-3 text-base text-[var(--maed-coffee)] outline-none transition-colors focus:border-[var(--maed-accent)] focus:shadow-[0_0_0_3px_var(--maed-accent-light)] disabled:bg-[var(--maed-paper-dark)] disabled:text-[var(--maed-muted)]";
const primaryButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--maed-accent-dark)] px-4 text-[15px] font-semibold text-white transition-colors hover:bg-[#a33218] disabled:cursor-not-allowed disabled:opacity-55";
const secondaryButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-[1.5px] border-[var(--maed-border-strong)] bg-[var(--maed-surface)] px-4 text-[15px] font-semibold text-[var(--maed-coffee)] transition-colors hover:bg-[var(--maed-paper-dark)] disabled:cursor-not-allowed disabled:opacity-55";
const dangerButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--maed-danger-solid)] px-4 text-[15px] font-semibold text-white transition-colors hover:brightness-90 disabled:cursor-not-allowed disabled:opacity-55";
const ghostButton =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-transparent px-4 text-[15px] font-semibold text-[var(--maed-coffee)] transition-colors hover:bg-[var(--maed-paper-dark)] disabled:cursor-not-allowed disabled:opacity-55";

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function ErrorAlert({ message, spacing = "mt-3.5" }: { message: string; spacing?: string }) {
  return (
    <div
      role="alert"
      className={`${spacing} flex items-start gap-2 rounded-xl border border-[#f3c9c4] bg-[var(--maed-danger-bg)] px-3 py-2.5 text-[12.5px] leading-[1.4] text-[var(--maed-danger)]`}
    >
      <AlertCircle className="mt-px size-[17px] shrink-0" aria-hidden />
      <span>{message}</span>
    </div>
  );
}

export function SettingsView({
  venue,
  email,
  hasPassword,
  hasGoogle,
  deletionVerified,
  googleReauth,
  googleReauthError,
  publicUrl,
  categories,
  items,
}: Props) {
  const router = useRouter();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [deleteEntry, setDeleteEntry] = useState<DeleteEntry | null>(() => {
    if (googleReauth) return { start: "google" };
    if (googleReauthError) {
      return { start: "reauth", error: deleteAccountCopy.reauth.error };
    }
    return null;
  });
  const [toast, setToast] = useState<string | null>(null);
  const [isPublished, setIsPublished] = useState(venue.published);
  const [reauthVerified, setReauthVerified] = useState(deletionVerified);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!googleReauth && !googleReauthError) return;

    const url = new URL(window.location.href);
    url.searchParams.delete("reauth");
    window.history.replaceState({}, "", url);
  }, [googleReauth, googleReauthError]);

  const publicHost = safeHost(publicUrl);

  function closeSheet() {
    setSheet(null);
  }

  function openDelete() {
    setDeleteEntry({ start: reauthVerified ? "confirm" : "reauth" });
  }

  function savedMessage(message: string) {
    setSheet(null);
    setToast(message);
    router.refresh();
  }

  return (
    <>
      <div className="pt-1 pb-6">
        <h1 className="sr-only">{settingsCopy.title}</h1>

        <SettingsGroup title={settingsCopy.venueGroup}>
          <SettingsRow
            icon={<Pencil className="size-[18px]" aria-hidden />}
            label={settingsCopy.venueDetails}
            onClick={() => setSheet("venue")}
          />
          <SettingsRow
            icon={<QrCode className="size-[18px]" aria-hidden />}
            label={settingsCopy.qrCode}
            value={
              venue.published ? settingsCopy.qrReady : settingsCopy.qrPublishFirst
            }
            onClick={() => router.push("/dashboard/qr")}
          />
          <SettingsRow
            icon={<Eye className="size-[18px]" aria-hidden />}
            label={settingsCopy.previewMenu}
            onClick={() => router.push("/dashboard/preview")}
          />
          <SettingsRow
            as="a"
            href={publicUrl}
            target="_blank"
            rel="noreferrer"
            icon={<ExternalLink className="size-[18px]" aria-hidden />}
            label={settingsCopy.publicLink}
            value={`${publicHost}/m/${venue.slug}`}
          />
        </SettingsGroup>

        <SettingsGroup title={settingsCopy.accountGroup}>
          <SettingsRow
            icon={<User className="size-[18px]" aria-hidden />}
            label={settingsCopy.email}
            value={email}
            static
          />
          <SettingsRow
            icon={<Lock className="size-[18px]" aria-hidden />}
            label={
              hasPassword ? settingsCopy.changePassword : settingsCopy.setPassword
            }
            onClick={() => setSheet("password")}
          />
          <form action={signOutAction}>
            <SettingsRow
              as="button"
              type="submit"
              icon={<LogOut className="size-[18px]" aria-hidden />}
              label={settingsCopy.signOut}
            />
          </form>
        </SettingsGroup>

        <SettingsGroup title={settingsCopy.supportGroup}>
          <SettingsRow
            icon={<MessageCircle className="size-[18px]" aria-hidden />}
            label={settingsCopy.sendFeedback}
            onClick={() => setSheet("feedback")}
          />
          <SettingsRow
            icon={<Phone className="size-[18px]" aria-hidden />}
            label={settingsCopy.whatsappSupport}
            onClick={() => setSheet("feedback")}
          />
        </SettingsGroup>

        {isPublished ? (
          <SettingsGroup title={settingsCopy.dangerZone} danger>
            <SettingsRow
              danger
              icon={<AlertTriangle className="size-[18px]" aria-hidden />}
              label={settingsCopy.unpublish}
              onClick={() => setSheet("unpublish")}
            />
            <SettingsRow
              danger
              icon={<Trash2 className="size-[18px]" aria-hidden />}
              label={deleteAccountCopy.entry}
              onClick={openDelete}
            />
          </SettingsGroup>
        ) : (
          <>
            {venue.slugLocked ? (
              <SettingsGroup title={settingsCopy.pilotGroup}>
                <SettingsRow
                  icon={<Rocket className="size-[18px]" aria-hidden />}
                  label={homeCopy.publishMenu}
                  onClick={() => setSheet("republish")}
                />
              </SettingsGroup>
            ) : null}
            <SettingsGroup title={settingsCopy.dangerZone} danger>
              <SettingsRow
                danger
                icon={<Trash2 className="size-[18px]" aria-hidden />}
                label={deleteAccountCopy.entry}
                onClick={openDelete}
              />
            </SettingsGroup>
          </>
        )}
        <p className="mt-4 mb-1 text-center text-[11px] leading-[1.5] text-[var(--maed-muted)]">
          {isPublished
            ? settingsCopy.dangerHelperPublished
            : settingsCopy.dangerHelperDraft}
        </p>

        <p className="mt-[18px] mb-1 text-center text-[11px] leading-[1.5] text-[var(--maed-muted)]">
          {settingsCopy.footerTitle}
        </p>
      </div>

      {sheet === "venue" ? (
        <VenueSheet
          venue={venue}
          publicHost={publicHost}
          onClose={closeSheet}
          onSaved={() => savedMessage(settingsCopy.venueSheet.saved)}
        />
      ) : null}

      {sheet === "password" ? (
        <PasswordSheet
          hasPassword={hasPassword}
          onClose={closeSheet}
          onSaved={(message) => savedMessage(message)}
        />
      ) : null}

      {sheet === "feedback" ? (
        <FeedbackSheet
          venueName={venue.name}
          slug={venue.slug}
          onClose={closeSheet}
        />
      ) : null}

      {sheet === "unpublish" ? (
        <UnpublishSheet
          onClose={closeSheet}
          onUnpublished={() => {
            window.localStorage.removeItem("qrDownloaded");
            setIsPublished(false);
            setSheet(null);
            setToast(publishCopy.unpublish.toast);
            router.refresh();
          }}
        />
      ) : null}

      {sheet === "republish" ? (
        <RepublishSheet
          categories={categories}
          items={items}
          publicUrl={publicUrl}
          onClose={closeSheet}
          onRepublished={() => {
            setIsPublished(true);
            setSheet(null);
            setToast(publishCopy.republishToast);
            router.refresh();
          }}
        />
      ) : null}

      {deleteEntry ? (
        <DeleteAccountSheet
          start={deleteEntry.start}
          initialError={deleteEntry.error ?? null}
          hasPassword={hasPassword}
          hasGoogle={hasGoogle}
          published={isPublished}
          onClose={() => setDeleteEntry(null)}
          onVerified={() => setReauthVerified(true)}
          onUnpublish={() => {
            setDeleteEntry(null);
            setSheet("unpublish");
          }}
          onDeleted={() => {
            // Clear every item draft for this owner before redirect, without
            // touching unrelated sessionStorage values.
            clearAllItemDrafts();
            router.replace("/account-deleted");
            router.refresh();
          }}
        />
      ) : null}

      {toast ? <DashboardToast message={toast} /> : null}
    </>
  );
}

function DeleteAccountSheet({
  start,
  initialError,
  hasPassword,
  hasGoogle,
  published,
  onClose,
  onVerified,
  onUnpublish,
  onDeleted,
}: {
  start: "reauth" | "confirm" | "google";
  initialError: string | null;
  hasPassword: boolean;
  hasGoogle: boolean;
  published: boolean;
  onClose: () => void;
  onVerified: () => void;
  onUnpublish: () => void;
  onDeleted: () => void;
}) {
  const [step, setStep] = useState<"reauth" | "confirm" | "checking">(
    start === "google" ? "checking" : start,
  );
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState<string | null>(initialError);
  const [submitting, setSubmitting] = useState(false);
  const onVerifiedRef = useRef(onVerified);
  useEffect(() => {
    onVerifiedRef.current = onVerified;
  }, [onVerified]);

  useEffect(() => {
    if (start !== "google") return;

    let active = true;
    completeGoogleDeletionReauthAction()
      .then((result) => {
        if (!active) return;
        if (result.ok) {
          setError(null);
          onVerifiedRef.current();
          setStep("confirm");
        } else {
          setError(result.error);
          setStep("reauth");
        }
      })
      .catch(() => {
        if (!active) return;
        setError(deleteAccountCopy.reauth.error);
        setStep("reauth");
      });

    return () => {
      active = false;
    };
  }, [start]);

  const busy = submitting || step === "checking";

  function close() {
    if (busy) return;
    onClose();
  }

  async function submitPassword(event: FormEvent) {
    event.preventDefault();
    if (!password || submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      const result = await verifyDeletionPasswordAction({ password });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setPassword("");
      onVerified();
      setStep("confirm");
    } catch {
      setError(deleteAccountCopy.reauth.error);
    } finally {
      setSubmitting(false);
    }
  }

  async function continueWithGoogle() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const started = await startGoogleDeletionReauthAction();
      if (!started.ok) {
        setError(started.error);
        return;
      }

      const { error: authError } = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/dashboard/settings?reauth=google",
        errorCallbackURL: "/dashboard/settings?reauth=error",
        // Force a fresh Google authentication so the callback returns a new
        // `auth_time`; a silent redirect over an existing Google session is
        // rejected by the completion action.
        additionalParams: { ...GOOGLE_REAUTH_AUTHORIZATION_PARAMS },
      });
      if (authError) setError(deleteAccountCopy.reauth.error);
    } catch {
      setError(deleteAccountCopy.reauth.error);
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDelete() {
    if (confirmation !== "DELETE" || submitting) return;

    setSubmitting(true);
    setError(null);
    try {
      const result = await deleteAccountAction({ confirmation });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onDeleted();
    } catch {
      setError(deleteAccountCopy.confirm.error);
    } finally {
      setSubmitting(false);
    }
  }

  const title =
    step === "confirm"
      ? deleteAccountCopy.confirm.title
      : hasPassword
        ? deleteAccountCopy.reauth.passwordTitle
        : deleteAccountCopy.reauth.googleTitle;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={close}
        disabled={busy}
        className="absolute inset-0 bg-[rgba(31,26,23,0.46)] backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="maed-sheet-in relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[22px] bg-[var(--maed-paper)] shadow-[0_-16px_50px_rgba(0,0,0,0.24)]"
      >
        <div className="mx-auto mt-2.5 h-1 w-[38px] shrink-0 rounded-full bg-[var(--maed-border-strong)]" />
        <div className="shrink-0 px-5 pt-3 pb-1.5">
          <span className="mb-2.5 grid size-12 place-items-center rounded-full bg-[var(--maed-danger-bg)] text-[var(--maed-danger)]">
            {step === "confirm" ? (
              <AlertTriangle className="size-[23px]" aria-hidden />
            ) : (
              <Lock className="size-[22px]" aria-hidden />
            )}
          </span>
          <h2 className="mb-1 font-[family-name:var(--font-display)] text-[23px] leading-[1.15] font-semibold">
            {title}
          </h2>
          {step === "reauth" && !hasPassword ? (
            <p className="text-[12.5px] leading-[1.45] text-[var(--maed-muted)]">
              {deleteAccountCopy.reauth.googleBody}
            </p>
          ) : null}
        </div>

        <div className="min-h-0 overflow-y-auto px-5 pt-2.5 pb-4">
          {step === "checking" ? (
            <div className="flex min-h-24 items-center justify-center gap-2 text-[13px] text-[var(--maed-muted)]">
              <Loader2 className="size-4 animate-spin" aria-hidden />
              <span>{deleteAccountCopy.reauth.googleTitle}</span>
            </div>
          ) : null}

          {step === "reauth" ? (
            hasPassword ? (
              <form id="delete-account-reauth" onSubmit={submitPassword}>
                <label
                  htmlFor="delete-account-password"
                  className="mb-1.5 block text-[12.5px] font-semibold text-[var(--maed-coffee)]"
                >
                  {deleteAccountCopy.reauth.passwordLabel}
                </label>
                <input
                  id="delete-account-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={submitting}
                  className={inputClass}
                />
                {error ? <ErrorAlert message={error} /> : null}
                {hasGoogle ? (
                  <button
                    type="button"
                    onClick={() => void continueWithGoogle()}
                    disabled={submitting}
                    className={`${ghostButton} mt-3 w-full`}
                  >
                    {deleteAccountCopy.reauth.useGoogle}
                  </button>
                ) : null}
              </form>
            ) : (
              <>
                {error ? <ErrorAlert message={error} spacing="" /> : null}
              </>
            )
          ) : null}

          {step === "confirm" ? (
            <>
              <p className="text-[13px] leading-[1.5] text-[var(--maed-coffee-light)]">
                {deleteAccountCopy.confirm.body}
              </p>
              {published ? (
                <div className="mt-3.5 rounded-xl border border-[#f3c9c4] bg-[var(--maed-danger-bg)] px-3.5 py-3 text-[12.5px] leading-[1.45] text-[var(--maed-danger)]">
                  <strong>{deleteAccountCopy.confirm.liveWarning}</strong>
                </div>
              ) : null}
              {published ? (
                <button
                  type="button"
                  onClick={onUnpublish}
                  disabled={submitting}
                  className="mt-3 text-left text-[12.5px] font-semibold text-[var(--maed-accent-dark)] underline underline-offset-2 disabled:opacity-55"
                >
                  {deleteAccountCopy.confirm.unpublishInstead}
                </button>
              ) : null}
              <label
                htmlFor="delete-account-confirm"
                className="mt-4 mb-1.5 block text-[12.5px] font-semibold text-[var(--maed-coffee)]"
              >
                {deleteAccountCopy.confirm.typeInstruction}
              </label>
              <input
                id="delete-account-confirm"
                type="text"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                disabled={submitting}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                className={inputClass}
              />
              {error ? <ErrorAlert message={error} /> : null}
            </>
          ) : null}
        </div>

        <div className="flex shrink-0 gap-2 border-t border-[var(--maed-border)] px-5 pt-3 pb-[calc(14px+env(safe-area-inset-bottom))]">
          {step === "checking" ? null : (
            <button
              type="button"
              onClick={close}
              disabled={busy}
              className={`${secondaryButton} flex-1`}
            >
              {deleteAccountCopy.confirm.cancel}
            </button>
          )}

          {step === "reauth" && hasPassword ? (
            <button
              type="submit"
              form="delete-account-reauth"
              disabled={!password || submitting}
              className={`${primaryButton} flex-1`}
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                deleteAccountCopy.reauth.continue
              )}
            </button>
          ) : null}

          {step === "reauth" && !hasPassword ? (
            <button
              type="button"
              onClick={() => void continueWithGoogle()}
              disabled={submitting || !hasGoogle}
              className={`${primaryButton} flex-1`}
            >
              {submitting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                authCopy.googlePrimary
              )}
            </button>
          ) : null}

          {step === "confirm" ? (
            <button
              type="button"
              onClick={() => void confirmDelete()}
              disabled={confirmation !== "DELETE" || submitting}
              className={`${dangerButton} flex-1`}
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  {deleteAccountCopy.confirm.loading}
                </>
              ) : (
                deleteAccountCopy.confirm.cta
              )}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}


function UnpublishSheet({
  onClose,
  onUnpublished,
}: {
  onClose: () => void;
  onUnpublished: () => void;
}) {
  const [acknowledged, setAcknowledged] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (!acknowledged || submitting) return;
    setSubmitting(true);
    setError(null);
    const startedAt = Date.now();

    try {
      const result = await unpublishVenueAction();
      const remaining = 850 - (Date.now() - startedAt);
      if (remaining > 0) await delay(remaining);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      onUnpublished();
    } catch {
      const remaining = 850 - (Date.now() - startedAt);
      if (remaining > 0) await delay(remaining);
      setError(publishCopy.unpublish.error);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        disabled={submitting}
        className="absolute inset-0 bg-[rgba(31,26,23,0.46)] backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={publishCopy.unpublish.title}
        className="maed-sheet-in relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[22px] bg-[var(--maed-paper)] shadow-[0_-16px_50px_rgba(0,0,0,0.24)]"
      >
        <div className="mx-auto mt-2.5 h-1 w-[38px] shrink-0 rounded-full bg-[var(--maed-border-strong)]" />
        <div className="shrink-0 px-5 pt-3 pb-1.5">
          <span className="mb-2.5 grid size-12 place-items-center rounded-full bg-[var(--maed-danger-bg)] text-[var(--maed-danger)]">
            <AlertTriangle className="size-[23px]" aria-hidden />
          </span>
          <h2 className="mb-1 font-[family-name:var(--font-display)] text-[23px] leading-[1.15] font-semibold">
            {publishCopy.unpublish.title}
          </h2>
          <p className="text-[12.5px] leading-[1.45] text-[var(--maed-muted)]">
            {publishCopy.unpublish.subtitle}
          </p>
        </div>
        <div className="min-h-0 overflow-y-auto px-5 pt-2.5 pb-4">
          <div className="rounded-xl border border-[#f3c9c4] bg-[var(--maed-danger-bg)] px-3.5 py-3 text-[12.5px] leading-[1.45] text-[var(--maed-danger)]">
            <strong>{publishCopy.unpublish.warning}</strong>
            <p className="mt-1">{publishCopy.unpublish.body}</p>
          </div>
          <label className="mt-4 flex cursor-pointer items-start gap-3 text-[13px] leading-[1.4] text-[var(--maed-coffee)]">
            <input
              type="checkbox"
              checked={acknowledged}
              onChange={(event) => setAcknowledged(event.target.checked)}
              disabled={submitting}
              className="mt-0.5 size-4 accent-[var(--maed-accent-dark)]"
            />
            {publishCopy.unpublish.ack}
          </label>
          {error ? (
            <div
              role="alert"
              className="mt-3.5 flex items-start gap-2 rounded-xl border border-[#f3c9c4] bg-[var(--maed-danger-bg)] px-3 py-2.5 text-[12.5px] leading-[1.4] text-[var(--maed-danger)]"
            >
              <AlertCircle className="mt-px size-[17px] shrink-0" aria-hidden />
              <span>{error}</span>
            </div>
          ) : null}
        </div>
        <div className="flex shrink-0 gap-2 border-t border-[var(--maed-border)] px-5 pt-3 pb-[calc(14px+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className={`${secondaryButton} flex-1`}
          >
            {publishCopy.unpublish.ctaKeep}
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={!acknowledged || submitting}
            className={`${dangerButton} flex-1`}
          >
            {submitting ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                {publishCopy.unpublish.loading}
              </>
            ) : (
              publishCopy.unpublish.ctaUnpublish
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function RepublishSheet({
  categories,
  items,
  publicUrl,
  onClose,
  onRepublished,
}: {
  categories: number;
  items: number;
  publicUrl: string;
  onClose: () => void;
  onRepublished: () => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const displayLink = publicUrl.replace(/^https?:\/\//, "");

  async function confirm() {
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    const startedAt = Date.now();

    try {
      const result = await publishVenueAction();
      const remaining = 850 - (Date.now() - startedAt);
      if (remaining > 0) await delay(remaining);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      onRepublished();
    } catch {
      const remaining = 850 - (Date.now() - startedAt);
      if (remaining > 0) await delay(remaining);
      setError(publishCopy.modal.error);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        disabled={submitting}
        className="absolute inset-0 bg-[rgba(31,26,23,0.46)] backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={publishCopy.modal.title}
        className="maed-sheet-in relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[22px] bg-[var(--maed-paper)] shadow-[0_-16px_50px_rgba(0,0,0,0.24)]"
      >
        <div className="mx-auto mt-2.5 h-1 w-[38px] shrink-0 rounded-full bg-[var(--maed-border-strong)]" />
        <div className="shrink-0 px-5 pt-3 pb-1.5">
          <span className="mb-2.5 grid size-12 place-items-center rounded-full bg-[var(--maed-accent-light)] text-[var(--maed-accent-dark)]">
            <Rocket className="size-[23px]" aria-hidden />
          </span>
          <h2 className="mb-1 font-[family-name:var(--font-display)] text-[23px] leading-[1.15] font-semibold">
            {publishCopy.modal.title}
          </h2>
          <p className="text-[12.5px] leading-[1.45] text-[var(--maed-muted)]">
            {publishCopy.modal.subtitle}
          </p>
        </div>
        <div className="min-h-0 overflow-y-auto px-5 pt-2.5 pb-4">
          <div className="rounded-xl border border-[var(--maed-border)] bg-[var(--maed-surface)] px-3.5 py-1">
            <div className="flex min-h-10 items-center gap-3 border-b border-[var(--maed-border)] text-[12.5px]">
              <span className="shrink-0 text-[var(--maed-muted)]">
                {publishCopy.modal.summaryMenu}
              </span>
              <strong className="ml-auto text-right">
                {menuSummary(categories, items)}
              </strong>
            </div>
            <div className="flex min-h-10 items-center gap-3 text-[12.5px]">
              <span className="shrink-0 text-[var(--maed-muted)]">
                {publishCopy.modal.summaryLink}
              </span>
              <strong className="ml-auto min-w-0 text-right break-all text-[var(--maed-accent-dark)]">
                {displayLink}
              </strong>
            </div>
          </div>
          <ul className="mt-3.5 flex flex-col gap-2 text-[12.5px] text-[var(--maed-coffee-light)]">
            {publishCopy.modal.checklist.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          {error ? (
            <div role="alert" className="mt-3.5 text-[12.5px] text-[var(--maed-danger)]">
              {error}
            </div>
          ) : null}
        </div>
        <div className="flex shrink-0 gap-2 border-t border-[var(--maed-border)] px-5 pt-3 pb-[calc(14px+env(safe-area-inset-bottom))]">
          <button type="button" onClick={onClose} disabled={submitting} className={`${secondaryButton} flex-1`}>
            {publishCopy.modal.ctaSecondary}
          </button>
          <button type="button" onClick={() => void confirm()} disabled={submitting} className={`${primaryButton} flex-1`}>
            {submitting ? <><Loader2 className="size-4 animate-spin" aria-hidden />{publishCopy.modal.loading}</> : publishCopy.modal.ctaPrimary}
          </button>
        </div>
      </div>
    </div>
  );
}

function safeHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url.replace(/^https?:\/\//, "").split("/")[0] ?? "";
  }
}

function SettingsGroup({
  title,
  danger = false,
  children,
}: {
  title: string;
  danger?: boolean;
  children: ReactNode;
}) {
  const id = `settings-${title.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <section className="mb-[18px] flex flex-col" aria-labelledby={id}>
      <h2
        id={id}
        className="mb-[7px] ml-0.5 text-[11px] font-semibold tracking-[0.12em] text-[var(--maed-muted)] uppercase"
      >
        {title}
      </h2>
      <div
        className={`divide-y divide-[var(--maed-border)] overflow-hidden rounded-2xl border bg-[var(--maed-surface)] ${
          danger ? "border-[#f3c9c4]" : "border-[var(--maed-border)]"
        }`}
      >
        {children}
      </div>
    </section>
  );
}

type RowBaseProps = {
  icon: ReactNode;
  label: string;
  value?: string;
  danger?: boolean;
  static?: boolean;
  disabled?: boolean;
};

type SettingsRowProps = RowBaseProps &
  (
    | { as?: "button"; onClick?: () => void; type?: "button" | "submit" }
    | { as: "a"; href: string; target?: string; rel?: string }
  );

function SettingsRow(props: SettingsRowProps) {
  const { icon, label, value, danger, static: isStatic, disabled } = props;
  const className = `flex min-h-[50px] w-full items-center gap-2.5 bg-transparent px-3.5 py-2.5 text-left text-[13.5px] ${
    danger ? "text-[var(--maed-danger)]" : "text-[var(--maed-coffee)]"
  }`;
  const iconClass = danger
    ? "text-[var(--maed-danger)]"
    : "text-[var(--maed-muted)]";

  const content = (
    <>
      <span className={`shrink-0 ${iconClass}`}>{icon}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {value ? (
        <span className="ml-auto max-w-[170px] truncate text-xs text-[var(--maed-muted)]">
          {value}
        </span>
      ) : null}
      {isStatic ? null : (
        <ChevronRight
          className="size-4 shrink-0 text-[var(--maed-border-strong)]"
          aria-hidden
        />
      )}
    </>
  );

  if (isStatic) {
    return <div className={className}>{content}</div>;
  }

  if (props.as === "a") {
    return (
      <a
        href={props.href}
        target={props.target}
        rel={props.rel}
        className={`${className} hover:bg-[var(--maed-paper-dark)]`}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      type={props.type ?? "button"}
      onClick={props.onClick}
      disabled={disabled}
      aria-disabled={disabled ? true : undefined}
      className={`${className} hover:bg-[var(--maed-paper-dark)] disabled:hover:bg-transparent`}
    >
      {content}
    </button>
  );
}

type UploadStatus = "idle" | "compressing" | "uploading" | "done" | "error";

type ImageState = {
  file: File | null;
  url: string | null;
  preview: string | null;
  status: UploadStatus;
  progress: number;
  error: string | null;
};

const EMPTY_IMAGE: ImageState = {
  file: null,
  url: null,
  preview: null,
  status: "idle",
  progress: 0,
  error: null,
};

function savedImage(url: string | null): ImageState {
  if (!url) return EMPTY_IMAGE;
  return {
    file: null,
    url,
    preview: url,
    status: "idle",
    progress: 100,
    error: null,
  };
}

type VenueFormErrors = {
  name?: string;
  slug?: string;
  form?: string;
};

function VenueSheet({
  venue,
  publicHost,
  onClose,
  onSaved,
}: {
  venue: SettingsVenue;
  publicHost: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const initial = {
    name: venue.name,
    slug: venue.slug,
    address: venue.address ?? "",
    phone: venue.phone ?? "",
    instagram: venue.instagram ?? "",
  };
  const [values, setValues] = useState(initial);
  const [logo, setLogo] = useState<ImageState>(() => savedImage(venue.logoUrl));
  const [cover, setCover] = useState<ImageState>(() => savedImage(venue.coverUrl));
  const [errors, setErrors] = useState<VenueFormErrors>({});
  const [saving, setSaving] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useEffect(
    () => () => {
      if (logo.preview?.startsWith("blob:")) URL.revokeObjectURL(logo.preview);
      if (cover.preview?.startsWith("blob:")) URL.revokeObjectURL(cover.preview);
    },
    [logo.preview, cover.preview],
  );

  const isUploading =
    logo.status === "uploading" ||
    cover.status === "uploading" ||
    logo.status === "compressing" ||
    cover.status === "compressing";
  const isDirty =
    values.name !== initial.name ||
    values.slug !== initial.slug ||
    values.address !== initial.address ||
    values.phone !== initial.phone ||
    values.instagram !== initial.instagram ||
    logo.file !== null ||
    cover.file !== null ||
    logo.url !== venue.logoUrl ||
    cover.url !== venue.coverUrl;

  function requestClose() {
    if (saving || isUploading) return;
    if (isDirty) setConfirmDiscard(true);
    else onClose();
  }

  function handleClose() {
    if (saving || isUploading) return;
    if (confirmDiscard) {
      setConfirmDiscard(false);
      return;
    }
    requestClose();
  }

  function selectImage(file: File, kind: "logo" | "cover") {
    const validation = validateImageFile(file);
    const setter = kind === "logo" ? setLogo : setCover;
    if (!validation.ok) {
      // Keep the saved image so a rejected file cannot clear it on save.
      setter((prev) => ({
        ...prev,
        status: "error",
        error: validation.message,
        file: null,
      }));
      return;
    }

    setter((prev) => ({ ...prev, status: "compressing", error: null, progress: 0 }));
    void compressImageFile(file)
      .then((compressed) => {
        setter((prev) => {
          if (prev.preview?.startsWith("blob:")) URL.revokeObjectURL(prev.preview);
          return {
            ...prev,
            file: compressed,
            preview: URL.createObjectURL(compressed),
            status: "idle",
            progress: 100,
            error: null,
          };
        });
      })
      .catch(() => {
        // Drop only the failed candidate; the saved image stays.
        setter((prev) => ({
          ...prev,
          status: "error",
          error: settingsCopy.venueSheet.uploadError,
          file: null,
        }));
      });
  }

  function clearImage(kind: "logo" | "cover") {
    const setter = kind === "logo" ? setLogo : setCover;
    setter((prev) => {
      if (prev.preview?.startsWith("blob:")) URL.revokeObjectURL(prev.preview);
      return EMPTY_IMAGE;
    });
  }

  async function uploadField(
    image: ImageState,
    kind: "logo" | "cover",
    setter: Dispatch<SetStateAction<ImageState>>,
  ): Promise<string | null> {
    if (!image.file) return image.url ?? null;
    setter((prev) => ({ ...prev, status: "uploading", error: null, progress: 0 }));
    try {
      const url = await uploadImageFile(image.file, {
        field: kind,
        onProgress: (progress) =>
          setter((prev) => ({ ...prev, progress })),
      });
      setter((prev) => ({
        ...prev,
        status: "done",
        progress: 100,
        url,
        error: null,
      }));
      return url;
    } catch {
      setter((prev) => ({
        ...prev,
        status: "error",
        error: settingsCopy.venueSheet.uploadError,
      }));
      return null;
    }
  }

  function validate(): VenueFormErrors {
    const next: VenueFormErrors = {};
    const nameIssue = validateVenueName(normalizeVenueName(values.name));
    if (nameIssue) next.name = venueNameCopy[nameIssue];
    if (!locked) {
      const slugIssue = validateSlug(normalizeSlug(values.slug));
      if (slugIssue) next.slug = slugCopy[slugIssue];
    }
    return next;
  }

  async function attemptSave() {
    if (saving) return;
    setErrors({});
    const nextErrors = validate();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const logoUrl = await uploadField(logo, "logo", setLogo);
    if (logo.file && logoUrl === null) {
      setErrors({ form: settingsCopy.venueSheet.uploadError });
      return;
    }
    const coverUrl = await uploadField(cover, "cover", setCover);
    if (cover.file && coverUrl === null) {
      setErrors({ form: settingsCopy.venueSheet.uploadError });
      return;
    }

    setSaving(true);
    try {
      const result = await updateVenueSettingsAction({
        name: normalizeVenueName(values.name),
        slug: normalizeSlug(values.slug),
        logoUrl,
        coverUrl,
        address: values.address,
        phone: values.phone,
        instagram: normalizeInstagram(values.instagram),
      });
      if (!result.ok) {
        const field = result.field as VenueSettingsField | undefined;
        if (field === "name" || field === "slug") {
          setErrors({ [field]: result.error });
        } else {
          setErrors({ form: result.error });
        }
        return;
      }
      onSaved();
    } catch {
      setErrors({ form: settingsCopy.venueSheet.saveError });
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void attemptSave();
  }

  const locked = venue.slugLocked;
  const title = confirmDiscard
    ? settingsCopy.venueSheet.discardTitle
    : settingsCopy.venueSheet.title;

  return (
    <SheetShell title={title} onRequestClose={handleClose}>
      {confirmDiscard ? (
        <div className="flex flex-col">
          <div className="px-5 pt-3 pb-1.5">
            <h2 className="mb-1 font-[family-name:var(--font-display)] text-[23px] leading-[1.15] font-semibold">
              {settingsCopy.venueSheet.discardTitle}
            </h2>
            <p className="text-[12.5px] leading-[1.45] text-[var(--maed-muted)]">
              {settingsCopy.venueSheet.discardBody}
            </p>
          </div>
          <div className="flex gap-2 px-5 pt-3 pb-[calc(14px+env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setConfirmDiscard(false)}
              className={`${ghostButton} flex-1`}
            >
              {settingsCopy.venueSheet.keepEditing}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={saving || isUploading}
              className={`${dangerButton} flex-1`}
            >
              {settingsCopy.venueSheet.discardAction}
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="shrink-0 px-5 pt-3 pb-1.5">
            <h2 className="mb-1 font-[family-name:var(--font-display)] text-[23px] leading-[1.15] font-semibold">
              {settingsCopy.venueSheet.title}
            </h2>
            <p className="text-[12.5px] leading-[1.45] text-[var(--maed-muted)]">
              {settingsCopy.venueSheet.helper}
            </p>
          </div>

          <div className="min-h-0 overflow-y-auto px-5 pt-2.5 pb-4">
            {errors.form ? <ErrorBanner message={errors.form} /> : null}

            <div className="mb-4 flex flex-col gap-1.5">
              <label htmlFor="settings-name" className="text-[13px] font-semibold">
                {settingsCopy.venueSheet.nameLabel}
              </label>
              <input
                id="settings-name"
                value={values.name}
                maxLength={60}
                autoFocus
                onChange={(event) => {
                  setValues({ ...values, name: event.target.value });
                  setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={errors.name ? "settings-name-error" : undefined}
                className={inputClass}
              />
              {errors.name ? (
                <FieldError id="settings-name-error" message={errors.name} />
              ) : null}
            </div>

            <div className="mb-4 flex flex-col gap-1.5">
              <label htmlFor="settings-slug" className="text-[13px] font-semibold">
                {settingsCopy.venueSheet.slugLabel}
              </label>
              <div
                className={`flex min-h-12 items-center overflow-hidden rounded-xl border-[1.5px] border-[var(--maed-border-strong)] bg-[var(--maed-surface)] focus-within:border-[var(--maed-accent)] focus-within:shadow-[0_0_0_3px_var(--maed-accent-light)] ${
                  locked ? "bg-[var(--maed-paper-dark)]" : ""
                }`}
              >
                <span className="shrink-0 pl-3.5 text-[13px] text-[var(--maed-muted)]">
                  {publicHost}/m/
                </span>
                <input
                  id="settings-slug"
                  value={values.slug}
                  maxLength={40}
                  autoCapitalize="none"
                  spellCheck={false}
                  disabled={locked}
                  onChange={(event) => {
                    setValues({ ...values, slug: event.target.value });
                    setErrors((prev) => ({ ...prev, slug: undefined }));
                  }}
                  aria-invalid={errors.slug ? true : undefined}
                  aria-describedby={errors.slug ? "settings-slug-error" : undefined}
                  className="min-w-0 flex-1 border-0 bg-transparent px-1 py-3 text-base text-[var(--maed-coffee)] outline-none"
                />
              </div>
              {errors.slug ? (
                <FieldError id="settings-slug-error" message={errors.slug} />
              ) : (
                <p className="flex items-start gap-1.5 text-[12.5px] leading-[1.45] text-[var(--maed-muted)]">
                  {locked ? (
                    <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  ) : null}
                  {locked
                    ? settingsCopy.venueSheet.slugLockedHelper
                    : settingsCopy.venueSheet.slugEditableHelper}
                </p>
              )}
            </div>

            <ImageField
              id="settings-logo"
              label={settingsCopy.venueSheet.logoLabel}
              image={logo}
              shape="logo"
              onChange={(file) => selectImage(file, "logo")}
              onClear={() => clearImage("logo")}
            />
            <ImageField
              id="settings-cover"
              label={settingsCopy.venueSheet.coverLabel}
              image={cover}
              shape="cover"
              onChange={(file) => selectImage(file, "cover")}
              onClear={() => clearImage("cover")}
            />

            <TextField
              id="settings-address"
              label={settingsCopy.venueSheet.addressLabel}
              optional
              maxLength={120}
              placeholder={settingsCopy.venueSheet.addressPlaceholder}
              value={values.address}
              onChange={(value) => setValues({ ...values, address: value })}
            />
            <TextField
              id="settings-phone"
              label={settingsCopy.venueSheet.phoneLabel}
              optional
              maxLength={30}
              type="tel"
              placeholder={settingsCopy.venueSheet.phonePlaceholder}
              value={values.phone}
              onChange={(value) => setValues({ ...values, phone: value })}
            />
            <TextField
              id="settings-instagram"
              label={settingsCopy.venueSheet.instagramLabel}
              optional
              maxLength={40}
              placeholder={settingsCopy.venueSheet.instagramPlaceholder}
              value={values.instagram}
              onChange={(value) => setValues({ ...values, instagram: value })}
            />

            {((logo.status === "error" && logo.file) ||
              (cover.status === "error" && cover.file)) && (
              <button
                type="button"
                onClick={() => void attemptSave()}
                className="mt-1 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--maed-accent-dark)] underline"
              >
                {itemCopy.retry}
              </button>
            )}
          </div>

          <div className="flex shrink-0 gap-2 border-t border-[var(--maed-border)] px-5 pt-3 pb-[calc(14px+env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={requestClose}
              disabled={saving || isUploading}
              className={`${secondaryButton} flex-1`}
            >
              {settingsCopy.venueSheet.cancelAction}
            </button>
            <button
              type="submit"
              disabled={saving || isUploading}
              className={`${primaryButton} flex-1`}
            >
              {saving || isUploading ? (
                <>
                  <Spinner />
                  {isUploading
                    ? settingsCopy.venueSheet.uploading
                    : settingsCopy.venueSheet.saving}
                </>
              ) : (
                settingsCopy.venueSheet.saveAction
              )}
            </button>
          </div>
        </form>
      )}
    </SheetShell>
  );
}

function TextField({
  id,
  label,
  optional,
  value,
  onChange,
  maxLength,
  type = "text",
  placeholder,
}: {
  id: string;
  label: string;
  optional?: boolean;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  type?: "text" | "tel";
  placeholder?: string;
}) {
  return (
    <div className="mb-4 flex flex-col gap-1.5 last:mb-0">
      <label htmlFor={id} className="text-[13px] font-semibold">
        {label}{" "}
        {optional ? (
          <span className="font-normal text-[var(--maed-muted)]">
            {settingsCopy.venueSheet.optional}
          </span>
        ) : null}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        inputMode={type === "tel" ? "tel" : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={inputClass}
      />
    </div>
  );
}

function ImageField({
  id,
  label,
  image,
  shape,
  onChange,
  onClear,
}: {
  id: string;
  label: string;
  image: ImageState;
  shape: "logo" | "cover";
  onChange: (file: File) => void;
  onClear: () => void;
}) {
  const frame =
    shape === "logo"
      ? "aspect-square w-full max-w-[112px]"
      : "aspect-[16/7] w-full";
  return (
    <div className="mb-4 flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onChange(file);
          event.target.value = "";
        }}
      />
      {image.preview ? (
        <div className="flex items-end gap-3">
          <img
            src={image.preview}
            alt=""
            className={`${frame} rounded-xl border border-[var(--maed-border)] bg-[var(--maed-paper-dark)] object-cover`}
          />
          <div className="flex flex-col gap-1 pb-0.5">
            <label
              htmlFor={id}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-[var(--maed-border-strong)] bg-[var(--maed-surface)] px-3 py-1.5 text-center text-[12.5px] font-semibold"
            >
              {settingsCopy.venueSheet.photoChange}
            </label>
            <button
              type="button"
              onClick={onClear}
              className="min-h-11 rounded-lg px-3 py-1.5 text-[12.5px] font-semibold text-[var(--maed-danger)] hover:bg-[var(--maed-danger-bg)]"
            >
              {settingsCopy.venueSheet.photoRemove}
            </button>
          </div>
        </div>
      ) : (
        <label
          htmlFor={id}
          className={`${frame} flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[var(--maed-border-strong)] bg-[var(--maed-paper-dark)] text-center text-[12.5px] text-[var(--maed-muted)] hover:border-[var(--maed-accent)] hover:text-[var(--maed-accent-dark)]`}
        >
          <ImagePlus className="size-5" aria-hidden />
          {settingsCopy.venueSheet.photoAdd}
        </label>
      )}
      {image.status === "uploading" || image.status === "compressing" ? (
        <div className="mt-0.5">
          <div className="mb-1 flex justify-between text-[11px] text-[var(--maed-muted)]">
            <span>
              {image.status === "compressing"
                ? itemCopy.photoPreparing
                : onboardingCopy.uploading}
            </span>
            <span>{image.progress}%</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--maed-border)]">
            <div
              className="h-full rounded-full bg-[var(--maed-accent)]"
              style={{ width: `${image.progress}%` }}
            />
          </div>
        </div>
      ) : null}
      {image.status === "error" && image.error ? (
        <p className="text-[12.5px] leading-[1.35] text-[var(--maed-danger)]">
          {image.error}
        </p>
      ) : null}
    </div>
  );
}

const passwordIssueCopy: Record<PasswordIssue, string> = {
  currentRequired: settingsCopy.password.currentRequired,
  tooShort: settingsCopy.password.tooShort,
  tooLong: settingsCopy.password.tooLong,
  mismatch: settingsCopy.password.mismatch,
};

function PasswordSheet({
  hasPassword,
  onClose,
  onSaved,
}: {
  hasPassword: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const mode: PasswordMode = hasPassword ? "change" : "set";
  const [values, setValues] = useState({ current: "", next: "", confirm: "" });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const title =
    mode === "change"
      ? settingsCopy.password.changeTitle
      : settingsCopy.password.setTitle;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setError(null);

    const issue = passwordIssue(values, mode);
    if (issue) {
      setError(passwordIssueCopy[issue]);
      return;
    }

    setSaving(true);
    try {
      const result =
        mode === "change"
          ? await changePasswordAction({
              currentPassword: values.current,
              newPassword: values.next,
            })
          : await setPasswordAction({ newPassword: values.next });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onSaved(
        mode === "change"
          ? settingsCopy.password.changed
          : settingsCopy.password.set,
      );
    } catch {
      setError(settingsCopy.password.error);
    } finally {
      setSaving(false);
    }
  }

  return (
    <SheetShell title={title} onRequestClose={saving ? () => {} : onClose}>
      <form
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="shrink-0 px-5 pt-3 pb-1.5">
          <h2 className="mb-1 font-[family-name:var(--font-display)] text-[23px] leading-[1.15] font-semibold">
            {title}
          </h2>
          <p className="text-[12.5px] leading-[1.45] text-[var(--maed-muted)]">
            {settingsCopy.password.helper}
          </p>
        </div>

        <div className="min-h-0 overflow-y-auto px-5 pt-2.5 pb-4">
          {error ? <ErrorBanner message={error} /> : null}

          {mode === "change" ? (
            <PasswordField
              id="settings-current-password"
              label={settingsCopy.password.currentLabel}
              value={values.current}
              autoComplete="current-password"
              onChange={(value) => setValues({ ...values, current: value })}
            />
          ) : null}
          <PasswordField
            id="settings-new-password"
            label={settingsCopy.password.newLabel}
            value={values.next}
            autoComplete="new-password"
            onChange={(value) => setValues({ ...values, next: value })}
          />
          <PasswordField
            id="settings-confirm-password"
            label={settingsCopy.password.confirmLabel}
            value={values.confirm}
            autoComplete="new-password"
            onChange={(value) => setValues({ ...values, confirm: value })}
          />
        </div>

        <div className="flex shrink-0 gap-2 border-t border-[var(--maed-border)] px-5 pt-3 pb-[calc(14px+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className={`${secondaryButton} flex-1`}
          >
            {settingsCopy.venueSheet.cancelAction}
          </button>
          <button
            type="submit"
            disabled={saving}
            className={`${primaryButton} flex-1`}
          >
            {saving ? (
              <>
                <Spinner />
                {settingsCopy.password.saving}
              </>
            ) : (
              settingsCopy.password.saveAction
            )}
          </button>
        </div>
      </form>
    </SheetShell>
  );
}

function PasswordField({
  id,
  label,
  value,
  autoComplete,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  autoComplete: "current-password" | "new-password";
  onChange: (value: string) => void;
}) {
  return (
    <div className="mb-4 flex flex-col gap-1.5 last:mb-0">
      <label htmlFor={id} className="text-[13px] font-semibold">
        {label}
      </label>
      <input
        id={id}
        type="password"
        value={value}
        autoComplete={autoComplete}
        placeholder={
          autoComplete === "new-password"
            ? settingsCopy.password.placeholder
            : undefined
        }
        onChange={(event) => onChange(event.target.value)}
        className={inputClass}
      />
    </div>
  );
}

function SheetShell({
  title,
  onRequestClose,
  children,
}: {
  title: string;
  onRequestClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onRequestClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onRequestClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        onClick={onRequestClose}
        className="absolute inset-0 bg-[rgba(31,26,23,0.46)] backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="maed-sheet-in relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[22px] bg-[var(--maed-paper)] shadow-[0_-16px_50px_rgba(0,0,0,0.24)]"
      >
        <div className="mx-auto mt-2.5 h-1 w-[38px] shrink-0 rounded-full bg-[var(--maed-border-strong)]" />
        {children}
      </div>
    </div>
  );
}

function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <span
      id={id}
      className="flex items-start gap-1.5 text-[12.5px] leading-[1.35] text-[var(--maed-danger)]"
    >
      <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
      {message}
    </span>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="mb-3.5 flex items-start gap-2 rounded-xl border border-[#f3c9c4] bg-[var(--maed-danger-bg)] px-3 py-2.5 text-[12.5px] leading-[1.4] text-[var(--maed-danger)]"
    >
      <AlertCircle className="mt-px size-[17px] shrink-0" aria-hidden />
      <span>{message}</span>
    </div>
  );
}

function Spinner() {
  return (
    <span
      className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent"
      aria-hidden
    />
  );
}
