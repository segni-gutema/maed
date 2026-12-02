"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Copy,
  Info,
  Loader2,
  QrCode,
  Rocket,
} from "lucide-react";
import { publishVenueAction } from "@/app/dashboard/publish-actions";
import { menuSummary } from "@/lib/category";
import { homeCopy, publishCopy } from "@/lib/copy";

type Props = {
  publicUrl: string;
  published: boolean;
  hasPublishedBefore: boolean;
  categories: number;
  items: number;
};

type Step = {
  id: "items" | "publish" | "qr";
  title: string;
  description: string;
  done: boolean;
  current?: boolean;
};

type Modal = "publish" | "success" | null;

const buttonBase =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55";
const primaryButton =
  `${buttonBase} bg-[var(--maed-accent-dark)] text-white hover:bg-[#a33218]`;
const secondaryButton =
  `${buttonBase} border-[1.5px] border-[var(--maed-border-strong)] bg-[var(--maed-surface)] text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)]`;
const ghostButton =
  `${buttonBase} bg-transparent text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)]`;

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function HomeOverview({
  publicUrl,
  published,
  hasPublishedBefore,
  categories,
  items,
}: Props) {
  const router = useRouter();
  const [isPublished, setIsPublished] = useState(published);
  const [modal, setModal] = useState<Modal>(null);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!modal) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [modal]);

  useEffect(() => {
    if (!modal) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !publishing) setModal(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modal, publishing]);

  const steps: Step[] = [
    {
      id: "items",
      title: homeCopy.stepItems.title,
      description:
        items > 0 ? homeCopy.stepItems.ready(items) : homeCopy.stepItems.empty,
      done: items > 0,
    },
    {
      id: "publish",
      title: homeCopy.stepPublish.title,
      description: isPublished
        ? homeCopy.stepPublish.done
        : homeCopy.stepPublish.pending,
      done: isPublished,
    },
    {
      id: "qr",
      title: homeCopy.stepQr.title,
      description: isPublished ? homeCopy.stepQr.done : homeCopy.stepQr.pending,
      done: isPublished,
    },
  ];

  const done = steps.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done);
  if (next) next.current = true;

  const displayLink = publicUrl.replace(/^https?:\/\//, "");

  function goTo(path: string) {
    router.push(path);
  }

  function runStep(step: Step) {
    if (step.id === "items") return goTo("/dashboard/menu");
    if (step.id === "qr") return goTo("/dashboard/qr");
    if (isPublished) return goTo("/dashboard/preview");
    return openPublish();
  }

  function openPublish() {
    if (items < 1) {
      setToast(publishCopy.gate);
      window.setTimeout(() => goTo("/dashboard/menu"), 1100);
      return;
    }
    setError(null);
    setModal("publish");
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setToast(publishCopy.copied);
    } catch {
      setToast(publishCopy.copyError);
    }
  }

  async function confirmPublish() {
    if (publishing) return;
    setPublishing(true);
    setError(null);
    const startedAt = Date.now();

    // The approved copy requires the publishing spinner to stay visible for at
    // least 850 ms, whether the server succeeds or fails.
    async function waitForMinimumSpinner() {
      const remaining = 850 - (Date.now() - startedAt);
      if (remaining > 0) await delay(remaining);
    }

    try {
      const result = await publishVenueAction();
      await waitForMinimumSpinner();

      if (!result.ok) {
        // A stale client count can reach the server gate. Route to the Menu tab
        // as the gate requires instead of leaving the owner in the sheet.
        if (result.error === publishCopy.gate) {
          setModal(null);
          setToast(publishCopy.gate);
          router.push("/dashboard/menu");
          return;
        }
        setError(result.error);
        return;
      }

      setIsPublished(true);
      if (result.firstPublish) {
        setModal("success");
      } else {
        setModal(null);
        setToast(publishCopy.republishToast);
      }
      router.refresh();
    } catch {
      await waitForMinimumSpinner();
      setError(publishCopy.modal.error);
    } finally {
      setPublishing(false);
    }
  }

  function closeModal() {
    if (publishing) return;
    setModal(null);
  }

  function finishSuccess(path?: string) {
    setModal(null);
    router.refresh();
    if (path) router.push(path);
  }

  return (
    <>
      {isPublished ? (
        <div className="pb-6">
          <div className="pt-2 pb-4">
            <p className="mb-2 text-[10.5px] font-bold tracking-[0.12em] text-[var(--maed-live)] uppercase">
              {homeCopy.publishedEyebrow(items)}
            </p>
            <h1 className="mb-1.5 font-[family-name:var(--font-display)] text-[30px] leading-[1.12] font-semibold tracking-[-0.015em]">
              {homeCopy.publishedTitle}
            </h1>
            <p className="text-[14.5px] leading-[1.5] text-[var(--maed-coffee-light)]">
              {homeCopy.publishedLede}
            </p>
          </div>

          <section
            aria-label="Public page"
            className="mb-3.5 rounded-2xl border border-[var(--maed-border)] bg-[var(--maed-surface)] p-4 shadow-[0_1px_2px_rgba(31,26,23,0.06)]"
          >
            <div className="flex items-center justify-between gap-2.5">
              <span className="inline-flex min-h-6 items-center gap-1.5 rounded-full border border-[var(--maed-live-border)] bg-[var(--maed-live-bg)] px-2.5 text-[11px] font-bold text-[var(--maed-live)]">
                <span className="size-[7px] rounded-full bg-current" aria-hidden />
                {homeCopy.liveBadge}
              </span>
              <span className="text-[12.5px] text-[var(--maed-muted)]">
                {homeCopy.updatedJustNow}
              </span>
            </div>

            <div className="mt-2.5 mb-3 flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--maed-border)] bg-[var(--maed-paper)] py-1.5 pr-1.5 pl-3">
              <span className="min-w-0 flex-1 truncate text-[12.5px] text-[var(--maed-coffee-light)]">
                {displayLink}
              </span>
              <button
                type="button"
                onClick={() => void copyLink()}
                aria-label={homeCopy.copyLink}
                className="inline-grid size-[34px] shrink-0 place-items-center rounded-full text-[var(--maed-accent-dark)] hover:bg-[var(--maed-paper-dark)]"
              >
                <Copy className="size-[17px]" aria-hidden />
              </button>
            </div>

            <div className="flex gap-2">
              <Link
                href="/dashboard/preview"
                className={`${primaryButton} flex-1 px-3 text-sm`}
              >
                {homeCopy.viewMenu}
              </Link>
              <Link
                href="/dashboard/qr"
                className={`${secondaryButton} flex-1 px-3 text-sm`}
              >
                {homeCopy.qrCode}
              </Link>
            </div>
          </section>

          <section className="rounded-2xl border border-[var(--maed-border)] bg-[var(--maed-surface)] px-4 shadow-[0_1px_2px_rgba(31,26,23,0.06)]">
            <div className="flex items-center justify-between gap-2.5 py-2.5 pb-1.5">
              <strong className="text-sm font-semibold">
                {homeCopy.launchChecklist}
              </strong>
              <span className="inline-flex min-h-6 items-center rounded-full bg-[var(--maed-live-bg)] px-2.5 text-[11px] font-bold text-[var(--maed-live)]">
                {homeCopy.stepsDone(3)}
              </span>
            </div>
            {steps.map((step) => (
              <ChecklistRow key={step.id} step={step} onPress={runStep} />
            ))}
          </section>

          <MenuSummaryCard
            categories={categories}
            items={items}
            onClick={() => goTo("/dashboard/menu")}
          />
        </div>
      ) : (
        <div className="pb-6">
          <div className="pt-2 pb-4">
            <p className="mb-2 text-[10.5px] font-bold tracking-[0.12em] text-[var(--maed-muted)] uppercase">
              {homeCopy.draftEyebrow}
            </p>
            <h1 className="mb-1.5 font-[family-name:var(--font-display)] text-[30px] leading-[1.12] font-semibold tracking-[-0.015em]">
              {homeCopy.draftTitle}
            </h1>
            <p className="text-[14.5px] leading-[1.5] text-[var(--maed-coffee-light)]">
              {homeCopy.draftLede}
            </p>
          </div>

          <section className="mb-3 flex flex-col gap-2.5 rounded-2xl border border-[var(--maed-border)] bg-[var(--maed-surface)] px-4 py-3.5 shadow-[0_1px_2px_rgba(31,26,23,0.06)]">
            <div className="flex items-center justify-between gap-2.5">
              <strong className="text-sm font-semibold">
                {done} of 3 done
              </strong>
              <span className="text-[12.5px] text-[var(--maed-muted)]">
                {plural(items, "item", "items")}
              </span>
            </div>
            <div
              className="h-[7px] overflow-hidden rounded-full bg-[var(--maed-paper-dark)]"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={3}
              aria-valuenow={done}
            >
              <span
                className="block h-full rounded-full bg-[var(--maed-accent)] transition-[width] duration-300"
                style={{ width: `${(done / 3) * 100}%` }}
              />
            </div>
            <p className="text-[12.5px] text-[var(--maed-muted)]">
              {next
                ? `${homeCopy.nextPrefix} ${next.title}`
                : homeCopy.allStepsDone}
            </p>
          </section>

          <section className="rounded-2xl border border-[var(--maed-border)] bg-[var(--maed-surface)] px-4 shadow-[0_1px_2px_rgba(31,26,23,0.06)]">
            {steps.map((step) => (
              <ChecklistRow key={step.id} step={step} onPress={runStep} />
            ))}
          </section>

          {next ? (
            <button
              type="button"
              onClick={() => runStep(next)}
              className={`${primaryButton} mt-3 w-full`}
            >
              {next.id === "items"
                ? items > 0
                  ? homeCopy.editMenu
                  : homeCopy.addItems
                : next.id === "publish"
                  ? homeCopy.publishMenu
                  : homeCopy.getQr}
            </button>
          ) : null}

          <MenuSummaryCard
            categories={categories}
            items={items}
            onClick={() => goTo("/dashboard/menu")}
          />
        </div>
      )}

      {modal ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <button
            type="button"
            aria-label="Close"
            tabIndex={-1}
            onClick={closeModal}
            className="absolute inset-0 bg-[rgba(31,26,23,0.46)] backdrop-blur-[2px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              modal === "publish" ? publishCopy.modal.title : publishCopy.success.title
            }
            className="maed-sheet-in relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[22px] bg-[var(--maed-paper)] shadow-[0_-16px_50px_rgba(0,0,0,0.24)]"
          >
            <div className="mx-auto mt-2.5 h-1 w-[38px] shrink-0 rounded-full bg-[var(--maed-border-strong)]" />
            {modal === "publish" ? (
              <PublishSheet
                categories={categories}
                items={items}
                link={displayLink}
                error={error}
                publishing={publishing}
                showPermanentWarning={!hasPublishedBefore}
                onClose={closeModal}
                onConfirm={() => void confirmPublish()}
              />
            ) : (
              <SuccessSheet
                link={displayLink}
                onCopy={() => void copyLink()}
                onQr={() => finishSuccess("/dashboard/qr")}
                onPreview={() => finishSuccess("/dashboard/preview")}
                onBack={() => finishSuccess()}
              />
            )}
          </div>
        </div>
      ) : null}

      {toast ? (
        <div
          role="status"
          className="pointer-events-none fixed inset-x-3.5 bottom-[calc(78px+env(safe-area-inset-bottom))] z-[200] flex justify-center"
        >
          <span className="maed-toast-in inline-flex max-w-full items-center gap-2 rounded-full bg-[var(--maed-live-solid)] px-3.5 py-2.5 text-[12.5px] font-medium text-white shadow-[0_4px_14px_rgba(31,26,23,0.08)]">
            {toast}
          </span>
        </div>
      ) : null}
    </>
  );
}

function ChecklistRow({
  step,
  onPress,
}: {
  step: Step;
  onPress: (step: Step) => void;
}) {
  const icon = step.done ? (
    <Check className="size-[13px]" aria-hidden />
  ) : step.current ? (
    <ArrowRight className="size-[13px]" aria-hidden />
  ) : null;

  return (
    <button
      type="button"
      onClick={() => onPress(step)}
      className="flex w-full items-start gap-[11px] border-b border-[var(--maed-border)] py-[13px] text-left last:border-b-0"
    >
      <span
        className={`grid size-[26px] shrink-0 place-items-center rounded-full border-[1.5px] ${
          step.done
            ? "border-[var(--maed-live)] bg-[var(--maed-live)] text-white"
            : step.current
              ? "border-[var(--maed-accent)] bg-[var(--maed-accent-light)] text-[var(--maed-accent-dark)]"
              : "border-[var(--maed-border-strong)] text-[var(--maed-muted)]"
        }`}
        aria-hidden
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <strong
          className={`text-sm font-semibold ${
            step.done
              ? "text-[var(--maed-muted)] line-through decoration-1"
              : ""
          }`}
        >
          {step.title}
        </strong>
        <span
          className={`text-xs ${
            step.done
              ? "text-[var(--maed-sold-out)]"
              : "text-[var(--maed-muted)]"
          }`}
        >
          {step.description}
        </span>
      </span>
      <ChevronRight
        className="mt-[3px] ml-auto size-[17px] shrink-0 text-[var(--maed-border-strong)]"
        aria-hidden
      />
    </button>
  );
}

function MenuSummaryCard({
  categories,
  items,
  onClick,
}: {
  categories: number;
  items: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-[var(--maed-border)] bg-[var(--maed-surface)] px-4 py-3.5 text-left shadow-[0_1px_2px_rgba(31,26,23,0.06)]"
    >
      <span className="grid size-[38px] shrink-0 place-items-center rounded-[11px] bg-[var(--maed-secondary-light)] text-[var(--maed-secondary-ink)]">
        <BookOpen className="size-[19px]" aria-hidden />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <strong className="text-sm font-semibold">{homeCopy.yourMenu}</strong>
        <span className="text-xs text-[var(--maed-muted)]">
          {categories > 0
            ? menuSummary(categories, items)
            : homeCopy.emptyMenu}
        </span>
      </span>
      <ChevronRight
        className="size-[17px] shrink-0 text-[var(--maed-border-strong)]"
        aria-hidden
      />
    </button>
  );
}

function PublishSheet({
  categories,
  items,
  link,
  error,
  publishing,
  showPermanentWarning,
  onClose,
  onConfirm,
}: {
  categories: number;
  items: number;
  link: string;
  error: string | null;
  publishing: boolean;
  showPermanentWarning: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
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
        <div className="mb-3.5 rounded-xl border border-[var(--maed-border)] bg-[var(--maed-surface)] px-3.5 py-1">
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
              {link}
            </strong>
          </div>
        </div>

        <ul className="mb-3.5 flex flex-col gap-2">
          {publishCopy.modal.checklist.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2 text-[12.5px] text-[var(--maed-coffee-light)]"
            >
              <Check
                className="mt-px size-[15px] shrink-0 text-[var(--maed-live)]"
                aria-hidden
              />
              {item}
            </li>
          ))}
        </ul>

        {showPermanentWarning ? (
          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--maed-border)] bg-[var(--maed-paper-dark)] px-3.5 py-3 text-[12.5px] leading-[1.45] text-[var(--maed-coffee-light)]">
            <Info
              className="mt-px size-[17px] shrink-0 text-[var(--maed-secondary-ink)]"
              aria-hidden
            />
            <div>{publishCopy.modal.permanentWarning}</div>
          </div>
        ) : null}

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
          disabled={publishing}
          className={`${secondaryButton} flex-1`}
        >
          {publishCopy.modal.ctaSecondary}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={publishing}
          className={`${primaryButton} flex-1`}
        >
          {publishing ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              {publishCopy.modal.loading}
            </>
          ) : (
            publishCopy.modal.ctaPrimary
          )}
        </button>
      </div>
    </div>
  );
}

function SuccessSheet({
  link,
  onCopy,
  onQr,
  onPreview,
  onBack,
}: {
  link: string;
  onCopy: () => void;
  onQr: () => void;
  onPreview: () => void;
  onBack: () => void;
}) {
  return (
    <div className="flex flex-col items-center px-5 pt-4 text-center">
      <span className="grid size-[62px] place-items-center rounded-full bg-[var(--maed-live-bg)] text-[var(--maed-live)]">
        <Check className="size-[29px]" aria-hidden />
      </span>
      <h2 className="mt-0.5 mb-1 font-[family-name:var(--font-display)] text-[27px] leading-[1.15] font-semibold">
        {publishCopy.success.title}
      </h2>
      <p className="max-w-[280px] text-[13px] text-[var(--maed-muted)]">
        {publishCopy.success.subtitle}
      </p>

      <div className="mt-3 mb-1 flex min-h-11 w-full items-center gap-1.5 rounded-xl border border-[var(--maed-border)] bg-[var(--maed-paper)] py-1.5 pr-1.5 pl-3">
        <span className="min-w-0 flex-1 truncate text-left text-[12.5px] text-[var(--maed-coffee-light)]">
          {link}
        </span>
        <button
          type="button"
          onClick={onCopy}
          aria-label={homeCopy.copyLink}
          className="inline-grid size-[34px] shrink-0 place-items-center rounded-full text-[var(--maed-accent-dark)] hover:bg-[var(--maed-paper-dark)]"
        >
          <Copy className="size-[17px]" aria-hidden />
        </button>
      </div>

      <div className="flex w-full flex-col gap-2 pt-2.5 pb-[calc(14px+env(safe-area-inset-bottom))]">
        <button type="button" onClick={onQr} className={`${primaryButton} w-full`}>
          <QrCode className="size-[17px]" aria-hidden />
          {publishCopy.success.ctaQr}
        </button>
        <button
          type="button"
          onClick={onPreview}
          className={`${secondaryButton} w-full`}
        >
          {publishCopy.success.ctaPreview}
        </button>
        <button type="button" onClick={onBack} className={`${ghostButton} w-full`}>
          {publishCopy.success.ctaBack}
        </button>
      </div>
    </div>
  );
}
