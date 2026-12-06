"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronRight, Info, MessageCircle } from "lucide-react";
import { contactCopy, feedbackCopy } from "@/lib/copy";
import {
  FEEDBACK_NOTE_LIMIT,
  feedbackDeepLink,
  type FeedbackContext,
} from "@/lib/feedback";
import { primaryButton, secondaryButton } from "./button-styles";
import { SheetShell } from "./sheet";

type FeedbackTriggerProps = Pick<FeedbackContext, "venueName" | "slug"> & {
  variant: "card" | "icon";
};

type FeedbackSheetProps = Pick<FeedbackContext, "venueName" | "slug"> & {
  onClose: () => void;
};

const textareaClass =
  "min-h-[104px] w-full resize-y rounded-xl border-[1.5px] border-[var(--maed-border-strong)] bg-[var(--maed-surface)] px-3.5 py-3 text-base leading-[1.5] text-[var(--maed-coffee)] outline-none transition-colors placeholder:text-[var(--maed-muted)] focus:border-[var(--maed-accent)] focus:shadow-[0_0_0_3px_var(--maed-accent-light)]";

/** Feedback sheet whose visibility is controlled by its trigger. */
export function FeedbackSheet({
  venueName,
  slug,
  onClose,
}: FeedbackSheetProps) {
  const [note, setNote] = useState("");
  const atLimit = note.length >= FEEDBACK_NOTE_LIMIT;
  const pathname = usePathname();
  const link = feedbackDeepLink({
    venueName,
    slug,
    route: pathname,
    note,
  });

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <SheetShell label={feedbackCopy.modal.title} onClose={onClose}>
      <div className="shrink-0 px-5 pt-3 pb-1.5">
        <h2 className="mb-1 font-[family-name:var(--font-display)] text-[23px] leading-[1.15] font-semibold">
          {feedbackCopy.modal.title}
        </h2>
        <p className="text-[12.5px] leading-[1.45] text-[var(--maed-muted)]">
          {feedbackCopy.modal.subtitle}
        </p>
      </div>

      <div className="min-h-0 overflow-y-auto px-5 pt-2.5 pb-4">
        <label
          htmlFor="feedback-note"
          className="mb-1.5 block text-[13px] font-semibold"
        >
          {feedbackCopy.modal.label}
        </label>
        <textarea
          id="feedback-note"
          rows={4}
          maxLength={FEEDBACK_NOTE_LIMIT}
          value={note}
          placeholder={feedbackCopy.modal.placeholder}
          aria-describedby="feedback-note-limit"
          onChange={(event) => setNote(event.target.value)}
          className={textareaClass}
        />

        <div
          id="feedback-note-limit"
          aria-live="polite"
          className="mt-1.5 flex items-center justify-end gap-1.5 text-[11.5px]"
        >
          {atLimit ? (
            <span className="font-semibold text-[var(--maed-accent-dark)]">
              {feedbackCopy.modal.noteLimitReached}
            </span>
          ) : null}
          <span
            className={
              atLimit
                ? "text-[var(--maed-accent-dark)]"
                : "text-[var(--maed-muted)]"
            }
          >
            {note.length} / {FEEDBACK_NOTE_LIMIT}
          </span>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-xl border border-[var(--maed-border)] bg-[var(--maed-paper-dark)] px-3 py-2.5 text-[12.5px] leading-[1.45] text-[var(--maed-coffee-light)]">
          <Info
            className="mt-px size-[17px] shrink-0 text-[var(--maed-secondary-ink)]"
            aria-hidden
          />
          <span>{feedbackCopy.modal.note}</span>
        </div>
      </div>

      <div className="flex shrink-0 gap-2 border-t border-[var(--maed-border)] px-5 pt-3 pb-[14px]">
        <button type="button" onClick={onClose} className={`${secondaryButton} flex-1`}>
          {feedbackCopy.modal.cancel}
        </button>
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onClose}
          className={`${primaryButton} flex-1`}
        >
          <MessageCircle className="size-4" aria-hidden />
          {feedbackCopy.modal.cta}
        </a>
      </div>

      <p className="px-5 pb-[calc(16px+env(safe-area-inset-bottom))] text-center text-[11.5px] leading-[1.5] text-[var(--maed-muted)]">
        {feedbackCopy.modal.fallbackPrefix}{" "}
        <a
          href={contactCopy.telegramUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--maed-accent-dark)] underline underline-offset-2"
        >
          Telegram {contactCopy.telegramHandle}
        </a>{" "}
        ·{" "}
        <a
          href={`mailto:${contactCopy.email}`}
          className="text-[var(--maed-accent-dark)] underline underline-offset-2"
        >
          {contactCopy.email}
        </a>
      </p>
    </SheetShell>
  );
}

/**
 * The approved dashboard entry points: the home card and header icon from
 * prototype (#8). Both open the same feedback sheet.
 */
export function FeedbackTrigger({
  variant,
  ...context
}: FeedbackTriggerProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {variant === "card" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-3 flex w-full items-center gap-[11px] rounded-2xl border border-dashed border-[var(--maed-border-strong)] bg-transparent px-3.5 py-3 text-left"
        >
          <span className="grid size-[34px] shrink-0 place-items-center rounded-full bg-[var(--maed-secondary-light)] text-[var(--maed-secondary-ink)]">
            <MessageCircle className="size-[19px]" aria-hidden />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-px">
            <strong className="text-[13px] font-semibold">
              {feedbackCopy.card.title}
            </strong>
            <span className="text-[11.5px] text-[var(--maed-muted)]">
              {feedbackCopy.card.body}
            </span>
          </span>
          <ChevronRight
            className="size-[17px] shrink-0 text-[var(--maed-border-strong)]"
            aria-hidden
          />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Send feedback"
          className="inline-grid size-11 shrink-0 place-items-center rounded-full text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)]"
        >
          <MessageCircle className="size-5" aria-hidden />
        </button>
      )}

      {open ? (
        <FeedbackSheet {...context} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}
