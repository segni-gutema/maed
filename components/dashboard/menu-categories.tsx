"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  ChevronRight,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  createCategoryAction,
  deleteCategoryAction,
  renameCategoryAction,
} from "@/app/dashboard/menu/actions";
import {
  CATEGORY_DESCRIPTION_MAX,
  categoryDetail,
  categoryNameError,
  menuSummary,
  normalizeCategoryName,
} from "@/lib/category";
import { categoryCopy, emptyCopy, menuCopy } from "@/lib/copy";

export type MenuCategory = {
  id: string;
  name: string;
  description: string | null;
  itemCount: number;
  soldOutCount: number;
};

type Props = {
  categories: MenuCategory[];
  venue: { slug: string; published: boolean };
};

type FormValues = { name: string; description: string };
type FormErrors = { name?: string; form?: string };
type SheetKind = "form" | "options" | "delete" | null;
type Toast = { message: string; tone: "success" | "error" };

const buttonBase =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55";
const primaryButton =
  `${buttonBase} bg-[var(--maed-accent-dark)] text-white hover:bg-[#a33218]`;
const secondaryButton =
  `${buttonBase} border-[1.5px] border-[var(--maed-border-strong)] bg-[var(--maed-surface)] text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)]`;
const dangerButton =
  `${buttonBase} bg-[var(--maed-danger-solid)] text-white hover:bg-[#94201a]`;
const ghostButton =
  `${buttonBase} bg-transparent text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)]`;
const inputClass =
  "min-h-12 w-full rounded-xl border-[1.5px] border-[var(--maed-border-strong)] bg-[var(--maed-surface)] px-3.5 py-3 text-base text-[var(--maed-coffee)] outline-none transition-colors focus:border-[var(--maed-accent)] focus:shadow-[0_0_0_3px_var(--maed-accent-light)]";

export function MenuCategories({ categories, venue }: Props) {
  const router = useRouter();
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [formMode, setFormMode] = useState<"add" | "edit">("add");
  const [formCategoryId, setFormCategoryId] = useState<string | null>(null);
  const [formValues, setFormValues] = useState<FormValues>({
    name: "",
    description: "",
  });
  const [formInitial, setFormInitial] = useState<FormValues>({
    name: "",
    description: "",
  });
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  const totalItems = categories.reduce(
    (total, category) => total + category.itemCount,
    0,
  );
  const selectedCategory =
    categories.find((category) => category.id === formCategoryId) ?? null;
  const deletingCategory = sheet === "delete" ? selectedCategory : null;
  const optionsCategory = sheet === "options" ? selectedCategory : null;
  const isDirty =
    formValues.name !== formInitial.name ||
    formValues.description !== formInitial.description;

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!sheet) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [sheet]);

  useEffect(() => {
    if (!sheet) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (confirmDiscard) {
        setConfirmDiscard(false);
        return;
      }
      if (sheet === "form") {
        if (saving) return;
        if (isDirty) setConfirmDiscard(true);
        else setSheet(null);
        return;
      }
      setSheet(null);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sheet, confirmDiscard, isDirty, saving]);

  function showToast(message: string, tone: Toast["tone"] = "success") {
    setToast({ message, tone });
  }

  function openAdd(presetName = "") {
    const values = { name: presetName, description: "" };
    setFormMode("add");
    setFormCategoryId(null);
    setFormValues(values);
    setFormInitial(values);
    setFormErrors({});
    setConfirmDiscard(false);
    setSheet("form");
  }

  function openEdit(category: MenuCategory) {
    const values = {
      name: category.name,
      description: category.description ?? "",
    };
    setFormMode("edit");
    setFormCategoryId(category.id);
    setFormValues(values);
    setFormInitial(values);
    setFormErrors({});
    setConfirmDiscard(false);
    setSheet("form");
  }

  function openOptions(category: MenuCategory) {
    setFormCategoryId(category.id);
    setFormErrors({});
    setConfirmDiscard(false);
    setSheet("options");
  }

  function openDelete(category: MenuCategory) {
    setFormCategoryId(category.id);
    setFormErrors({});
    setConfirmDiscard(false);
    setSheet("delete");
  }

  function requestCloseForm() {
    if (saving) return;
    if (isDirty) setConfirmDiscard(true);
    else setSheet(null);
  }

  function closeSheet() {
    if (saving || deleting) return;
    setConfirmDiscard(false);
    setSheet(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    const name = normalizeCategoryName(formValues.name);
    const issue = categoryNameError(name);
    if (issue) {
      setFormErrors({ name: categoryCopy.name[issue] });
      return;
    }

    setSaving(true);
    setFormErrors({});
    try {
      const payload = { name, description: formValues.description };
      const result =
        formMode === "add"
          ? await createCategoryAction(payload)
          : await renameCategoryAction(formCategoryId ?? "", payload);

      if (!result.ok) {
        setFormErrors({
          [result.field ?? "form"]: result.error,
        });
        if (!result.field) showToast(result.error, "error");
        return;
      }

      setSheet(null);
      showToast(formMode === "add" ? categoryCopy.added : categoryCopy.saved);
      router.refresh();
    } catch {
      setFormErrors({ form: categoryCopy.saveError });
      showToast(categoryCopy.saveError, "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deletingCategory || deleting) return;
    setDeleting(true);
    setFormErrors({});
    try {
      const result = await deleteCategoryAction(deletingCategory.id);
      if (!result.ok) {
        setFormErrors({ form: result.error });
        showToast(result.error, "error");
        return;
      }
      setSheet(null);
      showToast(categoryCopy.deleted);
      router.refresh();
    } catch {
      setFormErrors({ form: categoryCopy.saveError });
      showToast(categoryCopy.saveError, "error");
    } finally {
      setDeleting(false);
    }
  }

  const sheetTitle = confirmDiscard
    ? categoryCopy.discardTitle
    : sheet === "form"
      ? formMode === "add"
        ? categoryCopy.newTitle
        : categoryCopy.renameTitle
      : sheet === "options"
        ? categoryCopy.optionsTitle
        : sheet === "delete"
          ? categoryCopy.deleteTitle(deletingCategory?.name ?? "")
          : "";

  return (
    <>
      <div className="pb-6">
        <StatusBanner venue={venue} />

        <div className="mt-1 flex items-end justify-between gap-2.5">
          <div>
            <h1 className="mb-1.5 font-[family-name:var(--font-display)] text-[30px] leading-[1.12] font-semibold tracking-[-0.015em]">
              {menuCopy.title}
            </h1>
            <p className="text-[12.5px] text-[var(--maed-muted)]">
              {menuSummary(categories.length, totalItems)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => openAdd()}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-[10px] border-[1.5px] border-[var(--maed-border-strong)] bg-[var(--maed-surface)] px-3.5 text-[13.5px] font-semibold text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)]"
          >
            <Plus className="size-[15px]" aria-hidden />
            {menuCopy.addCategoryShort}
          </button>
        </div>

        <div className="mt-3.5">
          {categories.length > 0 ? (
            <>
              {categories.map((category) => (
                <CategoryCard
                  key={category.id}
                  category={category}
                  onOptions={() => openOptions(category)}
                />
              ))}
              <button
                type="button"
                onClick={() => openAdd()}
                className="mt-1 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-transparent text-[15px] font-semibold text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)]"
              >
                <Plus className="size-[17px]" aria-hidden />
                {menuCopy.addCategory}
              </button>
            </>
          ) : (
            <EmptyMenu
              onAdd={() => openAdd()}
              onPick={(name) => openAdd(name)}
            />
          )}
        </div>
      </div>

      {sheet ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <button
            type="button"
            aria-label="Close"
            tabIndex={-1}
            onClick={() => {
              if (confirmDiscard) setConfirmDiscard(false);
              else if (sheet === "form") requestCloseForm();
              else closeSheet();
            }}
            className="absolute inset-0 bg-[rgba(31,26,23,0.46)] backdrop-blur-[2px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={sheetTitle}
            className="maed-sheet-in relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-[22px] bg-[var(--maed-paper)] shadow-[0_-16px_50px_rgba(0,0,0,0.24)]"
          >
            <div className="mx-auto mt-2.5 h-1 w-[38px] shrink-0 rounded-full bg-[var(--maed-border-strong)]" />

            {confirmDiscard ? (
              <DiscardSheet
                onKeepEditing={() => setConfirmDiscard(false)}
                onDiscard={() => {
                  setConfirmDiscard(false);
                  setSheet(null);
                }}
              />
            ) : sheet === "form" ? (
              <CategoryForm
                mode={formMode}
                values={formValues}
                errors={formErrors}
                saving={saving}
                onChange={setFormValues}
                onClose={requestCloseForm}
                onSubmit={handleSubmit}
              />
            ) : sheet === "options" && optionsCategory ? (
              <CategoryOptionsSheet
                category={optionsCategory}
                onRename={() => openEdit(optionsCategory)}
                onDelete={() => openDelete(optionsCategory)}
                onClose={closeSheet}
              />
            ) : deletingCategory ? (
              <DeleteSheet
                category={deletingCategory}
                errors={formErrors}
                deleting={deleting}
                onClose={closeSheet}
                onDelete={handleDelete}
              />
            ) : null}
          </div>
        </div>
      ) : null}

      {toast ? (
        <div
          role="status"
          className="pointer-events-none fixed inset-x-3.5 bottom-[calc(78px+env(safe-area-inset-bottom))] z-[200] flex justify-center"
        >
          <span
            className={`maed-toast-in inline-flex max-w-full items-center gap-2 rounded-full px-3.5 py-2.5 text-[12.5px] font-medium text-white shadow-[0_4px_14px_rgba(31,26,23,0.08)] ${
              toast.tone === "error"
                ? "bg-[var(--maed-danger-solid)]"
                : "bg-[var(--maed-live-solid)]"
            }`}
          >
            {toast.message}
          </span>
        </div>
      ) : null}
    </>
  );
}

function StatusBanner({ venue }: { venue: Props["venue"] }) {
  if (venue.published) {
    return (
      <div className="mb-3.5 flex items-center gap-1.5 rounded-xl border border-[var(--maed-live-border)] bg-[var(--maed-live-bg)] px-3 py-2.5 text-xs leading-[1.35] text-[var(--maed-live)]">
        <span className="size-2 rounded-full bg-current" aria-hidden />
        <strong>{menuCopy.live}</strong>
        <span>{menuCopy.liveBody}</span>
        <Link
          href={`/m/${venue.slug}`}
          className="ml-auto text-xs font-semibold underline underline-offset-2"
        >
          {menuCopy.view}
        </Link>
      </div>
    );
  }

  return (
    <div className="mb-3.5 flex items-center gap-1.5 rounded-xl border border-[#f1d9b5] bg-[var(--maed-secondary-light)] px-3 py-2.5 text-xs leading-[1.35] text-[var(--maed-secondary-ink)]">
      <strong>{menuCopy.draftLabel}</strong>
      <span>· {menuCopy.draftBody}</span>
    </div>
  );
}

function CategoryCard({
  category,
  onOptions,
}: {
  category: MenuCategory;
  onOptions: () => void;
}) {
  return (
    <div className="mb-2.5 flex items-center gap-1 rounded-2xl border border-[var(--maed-border)] bg-[var(--maed-surface)] p-1 shadow-[0_1px_2px_rgba(31,26,23,0.06)]">
      <Link
        href={`/dashboard/menu/${category.id}`}
        className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-2.5 text-left active:bg-[var(--maed-paper-dark)]"
      >
        <span
          className="grid size-[42px] shrink-0 place-items-center rounded-xl bg-[var(--maed-paper-dark)] font-[family-name:var(--font-display)] text-[19px] font-bold text-[var(--maed-accent-dark)]"
          aria-hidden
        >
          {category.name.slice(0, 1).toUpperCase()}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-px">
          <strong className="truncate text-sm font-semibold">
            {category.name}
          </strong>
          <span className="text-[11.5px] text-[var(--maed-muted)]">
            {categoryDetail(category.itemCount, category.soldOutCount)}
          </span>
        </span>
        <ChevronRight className="size-[17px] shrink-0 text-[var(--maed-border-strong)]" aria-hidden />
      </Link>
      <button
        type="button"
        onClick={onOptions}
        aria-label={categoryCopy.optionsLabel(category.name)}
        className="grid size-[38px] shrink-0 place-items-center rounded-full text-[var(--maed-muted)] hover:bg-[var(--maed-paper-dark)]"
      >
        <MoreHorizontal className="size-[19px]" aria-hidden />
      </button>
    </div>
  );
}

function EmptyMenu({
  onAdd,
  onPick,
}: {
  onAdd: () => void;
  onPick: (name: string) => void;
}) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-4 py-7 text-center">
      <div className="mb-1 grid size-[58px] place-items-center rounded-full bg-[var(--maed-paper-dark)] text-[var(--maed-accent-dark)]">
        <BookOpen className="size-[27px]" aria-hidden />
      </div>
      <h2 className="font-[family-name:var(--font-display)] text-[22px] font-semibold">
        {emptyCopy.noCategories.title}
      </h2>
      <p className="max-w-[260px] text-[13px] leading-[1.45] text-[var(--maed-muted)]">
        {emptyCopy.noCategories.body}
      </p>
      <div className="my-1 flex flex-wrap justify-center gap-1.5">
        {menuCopy.suggestions.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => onPick(name)}
            className="min-h-9 rounded-full border border-[var(--maed-border-strong)] bg-[var(--maed-surface)] px-3 text-[12.5px] font-medium text-[var(--maed-coffee)] active:border-[var(--maed-accent)] active:bg-[var(--maed-accent-light)]"
          >
            {name}
          </button>
        ))}
      </div>
      <button type="button" onClick={onAdd} className={`${primaryButton} mt-2`}>
        <Plus className="size-[17px]" aria-hidden />
        {emptyCopy.noCategories.action}
      </button>
    </div>
  );
}

function CategoryForm({
  mode,
  values,
  errors,
  saving,
  onChange,
  onClose,
  onSubmit,
}: {
  mode: "add" | "edit";
  values: FormValues;
  errors: FormErrors;
  saving: boolean;
  onChange: (values: FormValues) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 px-5 pt-3 pb-1.5">
        <h2 className="mb-1 font-[family-name:var(--font-display)] text-[23px] leading-[1.15] font-semibold">
          {mode === "add" ? categoryCopy.newTitle : categoryCopy.renameTitle}
        </h2>
        <p className="text-[12.5px] leading-[1.45] text-[var(--maed-muted)]">
          {categoryCopy.formHelper}
        </p>
      </div>

      <div className="min-h-0 overflow-y-auto px-5 pt-2.5 pb-4">
        {errors.form ? <ErrorBanner message={errors.form} /> : null}

        <div className="mb-4 flex flex-col gap-1.5">
          <label htmlFor="category-name" className="text-[13px] font-semibold">
            {categoryCopy.nameLabel}
          </label>
          <input
            id="category-name"
            name="name"
            value={values.name}
            onChange={(event) =>
              onChange({ ...values, name: event.target.value })
            }
            placeholder={categoryCopy.namePlaceholder}
            autoFocus
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? "category-name-error" : undefined}
            className={inputClass}
          />
          {errors.name ? (
            <span
              id="category-name-error"
              className="flex items-start gap-1.5 text-[12.5px] leading-[1.35] text-[var(--maed-danger)]"
            >
              <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
              {errors.name}
            </span>
          ) : null}
        </div>

        <div className="mb-1 flex flex-col gap-1.5">
          <label
            htmlFor="category-description"
            className="text-[13px] font-semibold"
          >
            {categoryCopy.descriptionLabel}{" "}
            <span className="font-normal text-[var(--maed-muted)]">
              {categoryCopy.optional}
            </span>
          </label>
          <textarea
            id="category-description"
            name="description"
            rows={2}
            maxLength={CATEGORY_DESCRIPTION_MAX}
            value={values.description}
            onChange={(event) =>
              onChange({ ...values, description: event.target.value })
            }
            placeholder={categoryCopy.descriptionPlaceholder}
            className={`${inputClass} min-h-[88px] resize-y`}
          />
        </div>
      </div>

      <div className="flex shrink-0 gap-2 border-t border-[var(--maed-border)] px-5 pt-3 pb-[calc(14px+env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={onClose}
          disabled={saving}
          className={`${secondaryButton} flex-1`}
        >
          {categoryCopy.cancel}
        </button>
        <button
          type="submit"
          disabled={saving}
          className={`${primaryButton} flex-1`}
        >
          {saving ? (
            <>
              <Spinner />
              {categoryCopy.saving}
            </>
          ) : mode === "add" ? (
            categoryCopy.addAction
          ) : (
            categoryCopy.saveAction
          )}
        </button>
      </div>
    </form>
  );
}

function CategoryOptionsSheet({
  category,
  onRename,
  onDelete,
  onClose,
}: {
  category: MenuCategory;
  onRename: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 px-5 pt-3 pb-1.5">
        <h2 className="mb-1 font-[family-name:var(--font-display)] text-[23px] leading-[1.15] font-semibold">
          {category.name}
        </h2>
        <p className="text-[12.5px] leading-[1.45] text-[var(--maed-muted)]">
          {categoryCopy.optionsTitle}
        </p>
      </div>

      <div className="min-h-0 overflow-y-auto px-5 pt-2.5 pb-4">
        <div className="overflow-hidden rounded-2xl border border-[var(--maed-border)] bg-[var(--maed-surface)]">
          <button
            type="button"
            onClick={onRename}
            className="flex min-h-[50px] w-full items-center gap-2.5 border-b border-[var(--maed-border)] px-3.5 py-2.5 text-left text-[13.5px] font-medium hover:bg-[var(--maed-paper-dark)]"
          >
            <Pencil className="size-[18px] text-[var(--maed-muted)]" aria-hidden />
            {categoryCopy.renameAction}
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="flex min-h-[50px] w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13.5px] font-medium text-[var(--maed-danger)] hover:bg-[var(--maed-danger-bg)]"
          >
            <Trash2 className="size-[18px]" aria-hidden />
            {categoryCopy.deleteAction}
          </button>
        </div>
      </div>

      <div className="flex shrink-0 border-t border-[var(--maed-border)] px-5 pt-3 pb-[calc(14px+env(safe-area-inset-bottom))]">
        <button type="button" onClick={onClose} className={`${secondaryButton} flex-1`}>
          {categoryCopy.cancel}
        </button>
      </div>
    </div>
  );
}

function DeleteSheet({
  category,
  errors,
  deleting,
  onClose,
  onDelete,
}: {
  category: MenuCategory;
  errors: FormErrors;
  deleting: boolean;
  onClose: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 px-5 pt-3 pb-1.5">
        <h2 className="mb-1 font-[family-name:var(--font-display)] text-[23px] leading-[1.15] font-semibold">
          {categoryCopy.deleteTitle(category.name)}
        </h2>
        <p className="text-[12.5px] leading-[1.45] text-[var(--maed-muted)]">
          {categoryCopy.deleteBody(category.itemCount)}
        </p>
      </div>

      <div className="min-h-0 overflow-y-auto px-5 pt-2.5 pb-4">
        {errors.form ? <ErrorBanner message={errors.form} /> : null}
      </div>

      <div className="flex shrink-0 gap-2 border-t border-[var(--maed-border)] px-5 pt-3 pb-[calc(14px+env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={onClose}
          disabled={deleting}
          className={`${secondaryButton} flex-1`}
        >
          {categoryCopy.cancel}
        </button>
        <button
          type="button"
          onClick={onDelete}
          disabled={deleting}
          className={`${dangerButton} flex-1`}
        >
          {deleting ? <Spinner /> : null}
          {categoryCopy.deleteAction}
        </button>
      </div>
    </div>
  );
}

function DiscardSheet({
  onKeepEditing,
  onDiscard,
}: {
  onKeepEditing: () => void;
  onDiscard: () => void;
}) {
  return (
    <div className="flex flex-col">
      <div className="px-5 pt-3 pb-1.5">
        <h2 className="mb-1 font-[family-name:var(--font-display)] text-[23px] leading-[1.15] font-semibold">
          {categoryCopy.discardTitle}
        </h2>
      </div>
      <div className="flex gap-2 px-5 pt-3 pb-[calc(14px+env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={onKeepEditing}
          className={`${ghostButton} flex-1`}
        >
          {categoryCopy.keepEditing}
        </button>
        <button
          type="button"
          onClick={onDiscard}
          className={`${dangerButton} flex-1`}
        >
          {categoryCopy.discardAction}
        </button>
      </div>
    </div>
  );
}

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="mb-3.5 flex items-start gap-2 rounded-xl border border-[#f3c9c4] bg-[var(--maed-danger-bg)] px-3 py-2.5 text-[12.5px] leading-[1.4] text-[var(--maed-danger)]">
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
