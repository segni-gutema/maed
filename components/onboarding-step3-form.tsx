"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Info } from "lucide-react";
import { createFirstCategoryAndItemAction } from "@/app/onboarding/actions";
import {
  categoryCopy,
  itemCopy,
  onboardingCopy,
} from "@/lib/copy";
import {
  categoryNameError,
  normalizeCategoryName,
} from "@/lib/category";
import { formatPrice } from "@/app/lib/public-menu/format";
import {
  itemNameError,
  normalizeItemName,
  parseItemPrice,
} from "@/lib/item";

type FieldErrors = {
  category?: string;
  item?: string;
  price?: string;
  form?: string;
};

const inputBase =
  "min-h-12 w-full rounded-xl border-[1.5px] px-3.5 py-3 text-base text-[var(--maed-coffee)] outline-none transition-colors focus:border-[var(--maed-accent)] focus:shadow-[0_0_0_3px_var(--maed-accent-light)]";

const buttonBase =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55";

function inputClass(error?: string): string {
  return `${inputBase} ${
    error
      ? "border-[var(--maed-danger)]"
      : "border-[var(--maed-border-strong)]"
  } bg-[var(--maed-surface)]`;
}

function FieldError({ message }: { message: string }) {
  return (
    <p className="flex items-start gap-1.5 text-[12.5px] leading-[1.35] text-[var(--maed-danger)]">
      <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
      <span>{message}</span>
    </p>
  );
}

export function OnboardingStep3Form() {
  const router = useRouter();
  const [categoryName, setCategoryName] = useState("");
  const [itemName, setItemName] = useState("");
  const [price, setPrice] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [skipping, setSkipping] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const hasContent =
    categoryName.trim() !== "" ||
    itemName.trim() !== "" ||
    price.trim() !== "";
  const busy = saving || skipping;

  useEffect(() => {
    if (!confirmDiscard) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setConfirmDiscard(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirmDiscard]);

  function validate(): FieldErrors {
    const next: FieldErrors = {};
    const categoryIssue = categoryNameError(categoryName);
    if (categoryIssue) next.category = categoryCopy.name[categoryIssue];

    const itemIssue = itemNameError(itemName);
    if (itemIssue) next.item = itemCopy.name[itemIssue];

    const parsedPrice = parseItemPrice(price);
    if (!parsedPrice.ok) next.price = parsedPrice.message;

    return next;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      const result = await createFirstCategoryAndItemAction({
        categoryName: normalizeCategoryName(categoryName),
        itemName: normalizeItemName(itemName),
        price,
      });

      if (!result.ok) {
        const field = result.field ?? "form";
        setErrors({
          [field]: result.error,
        } as FieldErrors);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setErrors({ form: itemCopy.savingError });
    } finally {
      setSaving(false);
    }
  }

  function skipNow() {
    if (busy) return;
    if (hasContent) {
      setConfirmDiscard(true);
      return;
    }
    setSkipping(true);
    router.push("/dashboard");
    router.refresh();
  }

  function discardAndSkip() {
    setConfirmDiscard(false);
    setSkipping(true);
    router.push("/dashboard");
    router.refresh();
  }

  function goBack() {
    if (busy) return;
    // Refresh after navigating so step 2 re-reads the saved venue row instead
    // of restoring a cached blank form.
    router.push("/onboarding/step2");
    router.refresh();
  }

  const parsedPreviewPrice = parseItemPrice(price);
  const previewPrice = parsedPreviewPrice.ok
    ? formatPrice(parsedPreviewPrice.santim)
    : `ETB ${price.trim() || "0"}`;
  const previewName = itemName.trim() || onboardingCopy.step3PreviewPlaceholder;

  return (
    <>
      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="flex min-h-svh flex-col items-center bg-[var(--maed-paper-dark)]"
      >
        <div className="flex min-h-svh w-full max-w-[430px] flex-col bg-[var(--maed-paper)]">
        <header className="flex min-h-14 items-center gap-2.5 px-3.5 py-1.5">
          <button
            type="button"
            onClick={goBack}
            disabled={busy}
            aria-label="Go back"
            className="inline-grid size-11 shrink-0 place-items-center rounded-full text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)] disabled:opacity-55"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </button>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="h-[7px] overflow-hidden rounded-full bg-[var(--maed-paper-dark)]">
              <span className="block h-full w-full rounded-full bg-[var(--maed-accent)]" />
            </div>
            <span className="text-[10.5px] font-semibold tracking-[0.04em] text-[var(--maed-muted)]">
              {onboardingCopy.step3Progress}
            </span>
          </div>
          <span className="size-11 shrink-0" aria-hidden />
        </header>

        <div className="flex-1 px-5 pt-2.5 pb-7">
          <p className="mb-2 text-[10.5px] font-bold tracking-[0.12em] text-[var(--maed-muted)] uppercase">
            {onboardingCopy.step3Eyebrow}
          </p>
          <h1 className="mb-1.5 font-[family-name:var(--font-display)] text-[30px] leading-[1.12] font-semibold tracking-[-0.015em]">
            {onboardingCopy.step3Title}
          </h1>
          <p className="mb-[18px] text-[14.5px] leading-[1.5] text-[var(--maed-coffee-light)]">
            {onboardingCopy.step3Lede}
          </p>

          <div className="mb-4 flex flex-col gap-1.5">
            <label
              htmlFor="first-category"
              className="text-[13px] font-semibold text-[var(--maed-coffee)]"
            >
              {onboardingCopy.step3CategoryLabel}
            </label>
            <input
              id="first-category"
              name="categoryName"
              type="text"
              value={categoryName}
              onChange={(event) => {
                setCategoryName(event.target.value);
                if (errors.category) {
                  setErrors((current) => ({
                    ...current,
                    category: undefined,
                  }));
                }
              }}
              placeholder={categoryCopy.namePlaceholder}
              aria-invalid={errors.category ? "true" : undefined}
              aria-describedby={
                errors.category ? "first-category-error" : undefined
              }
              className={inputClass(errors.category)}
            />
            {errors.category && (
              <div id="first-category-error">
                <FieldError message={errors.category} />
              </div>
            )}
          </div>

          <div className="mb-4 flex flex-col gap-1.5">
            <label
              htmlFor="first-item"
              className="text-[13px] font-semibold text-[var(--maed-coffee)]"
            >
              {onboardingCopy.step3DishLabel}
            </label>
            <input
              id="first-item"
              name="itemName"
              type="text"
              value={itemName}
              onChange={(event) => {
                setItemName(event.target.value);
                if (errors.item) {
                  setErrors((current) => ({ ...current, item: undefined }));
                }
              }}
              placeholder={itemCopy.namePlaceholder}
              aria-invalid={errors.item ? "true" : undefined}
              aria-describedby={errors.item ? "first-item-error" : undefined}
              className={inputClass(errors.item)}
            />
            {errors.item && (
              <div id="first-item-error">
                <FieldError message={errors.item} />
              </div>
            )}
          </div>

          <div className="mb-4 flex flex-col gap-1.5">
            <label
              htmlFor="first-price"
              className="text-[13px] font-semibold text-[var(--maed-coffee)]"
            >
              {itemCopy.priceLabel}
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[13px] font-semibold text-[var(--maed-muted)]">
                ETB
              </span>
              <input
                id="first-price"
                name="price"
                type="text"
                inputMode="decimal"
                value={price}
                onChange={(event) => {
                  setPrice(event.target.value);
                  if (errors.price) {
                    setErrors((current) => ({ ...current, price: undefined }));
                  }
                }}
                placeholder={itemCopy.pricePlaceholder}
                aria-invalid={errors.price ? "true" : undefined}
                aria-describedby={
                  errors.price ? "first-price-error" : undefined
                }
                className={`${inputClass(errors.price)} pl-[46px]`}
              />
            </div>
            {errors.price && (
              <div id="first-price-error">
                <FieldError message={errors.price} />
              </div>
            )}
          </div>

          <div className="my-1 mb-3.5 rounded-xl border border-[var(--maed-border)] bg-[var(--maed-surface)] px-3.5 py-3">
            <div className="flex justify-between gap-2.5 text-[13px] font-semibold">
              <span className="min-w-0 truncate">{previewName}</span>
              <span className="shrink-0 font-[family-name:var(--font-display)] text-[14px] text-[var(--maed-accent-dark)]">
                {previewPrice}
              </span>
            </div>
            <p className="mt-[3px] text-[11.5px] text-[var(--maed-muted)]">
              {onboardingCopy.step3PreviewHelper}
            </p>
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-[var(--maed-border)] bg-[var(--maed-paper-dark)] px-3.5 py-3 text-[12.5px] leading-[1.45] text-[var(--maed-coffee-light)]">
            <Info
              className="mt-px size-[17px] shrink-0 text-[var(--maed-secondary-ink)]"
              aria-hidden
            />
            <div>{onboardingCopy.step3Note}</div>
          </div>

          {errors.form && (
            <div
              role="alert"
              className="mt-3.5 rounded-xl bg-[var(--maed-danger-bg)] px-3 py-2.5 text-[12.5px] text-[var(--maed-danger)]"
            >
              {errors.form}
            </div>
          )}
        </div>

        <footer className="sticky bottom-0 flex flex-col gap-2 border-t border-[var(--maed-border)] bg-[var(--maed-paper)] px-5 pt-3 pb-[calc(14px+env(safe-area-inset-bottom))]">
          <button
            type="submit"
            disabled={busy}
            className={`${buttonBase} bg-[var(--maed-accent-dark)] text-white hover:bg-[#a33218]`}
          >
            {saving ? onboardingCopy.saving : onboardingCopy.finishSetup}
          </button>
          <button
            type="button"
            onClick={skipNow}
            disabled={busy}
            className={`${buttonBase} bg-transparent text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)]`}
          >
            {onboardingCopy.skipForNow}
          </button>
        </footer>
        </div>
      </form>

      {confirmDiscard && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center sm:items-center">
          <div
            className="absolute inset-0 bg-[rgba(31,26,23,0.46)] backdrop-blur-[2px]"
            onClick={() => setConfirmDiscard(false)}
            aria-hidden
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="discard-dish-title"
            className="relative w-full max-w-[430px] overflow-hidden rounded-t-[22px] bg-[var(--maed-paper)] shadow-[0_-16px_50px_rgba(0,0,0,0.24)] sm:rounded-[22px] sm:shadow-[0_24px_70px_rgba(31,26,23,0.22)]"
          >
            <div className="mx-auto mt-[9px] h-1 w-[38px] rounded-full bg-[var(--maed-border-strong)]" />
            <div className="px-5 pt-3 pb-1.5">
              <h2
                id="discard-dish-title"
                className="mb-1 font-[family-name:var(--font-display)] text-[23px] leading-[1.15] font-semibold"
              >
                {onboardingCopy.discardDishTitle}
              </h2>
            </div>
            <div className="flex gap-2 border-t border-[var(--maed-border)] px-5 pt-3 pb-[calc(14px+env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className={`${buttonBase} flex-1 border-[1.5px] border-[var(--maed-border-strong)] bg-[var(--maed-surface)] text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)]`}
              >
                {onboardingCopy.keepEditing}
              </button>
              <button
                type="button"
                onClick={discardAndSkip}
                className={`${buttonBase} flex-1 bg-[var(--maed-danger-solid)] text-white hover:brightness-90`}
              >
                {onboardingCopy.discard}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
