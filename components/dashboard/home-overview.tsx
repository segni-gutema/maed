"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Copy,
} from "lucide-react";
import { menuSummary } from "@/lib/category";
import { homeCopy, publishCopy } from "@/lib/copy";
import { PublishSheet } from "./publish-sheet";
import { SuccessSheet } from "./publish-success";
import { SheetShell } from "./sheet";
import { FeedbackTrigger } from "./feedback-sheet";

type Props = {
  publicUrl: string;
  published: boolean;
  hasPublishedBefore: boolean;
  categories: number;
  items: number;
  venueName: string;
  slug: string;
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

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

export function HomeOverview({
  publicUrl,
  published,
  hasPublishedBefore,
  categories,
  items,
  venueName,
  slug,
}: Props) {
  const router = useRouter();
  const [isPublished, setIsPublished] = useState(published);
  const [modal, setModal] = useState<Modal>(null);
  const [sheetBusy, setSheetBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // The publish sheet owns its own Escape handling while a submit is in
  // flight; only the success step needs one from the page.
  useEffect(() => {
    if (modal !== "success") return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setModal(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modal]);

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

  function handlePublished(result: { firstPublish: boolean }) {
    setIsPublished(true);
    if (result.firstPublish) {
      setModal("success");
    } else {
      setModal(null);
      setToast(publishCopy.republishToast);
    }
    router.refresh();
  }

  function handlePublishGate() {
    setModal(null);
    setToast(publishCopy.gate);
    router.push("/dashboard/menu");
  }

  function closeModal() {
    if (sheetBusy) return;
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
          <FeedbackTrigger variant="card" venueName={venueName} slug={slug} />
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
          <FeedbackTrigger variant="card" venueName={venueName} slug={slug} />
        </div>
      )}

      {modal ? (
        <SheetShell
          label={
            modal === "publish" ? publishCopy.modal.title : publishCopy.success.title
          }
          onClose={closeModal}
          dismissible={!sheetBusy}
        >
          {modal === "publish" ? (
            <PublishSheet
              categories={categories}
              items={items}
              link={displayLink}
              showPermanentWarning={!hasPublishedBefore}
              onClose={closeModal}
              onGate={handlePublishGate}
              onPublished={handlePublished}
              onBusyChange={setSheetBusy}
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
        </SheetShell>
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
