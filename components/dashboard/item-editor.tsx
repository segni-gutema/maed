"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Image from "next/image";
import {
  AlertCircle,
  Camera,
  Info,
  Trash2,
  X,
} from "lucide-react";
import {
  createItemAction,
  deleteItemAction,
  setItemAvailabilityAction,
  setItemPriceAction,
  updateItemAction,
} from "@/app/dashboard/menu/[categoryId]/actions";
import type { ItemTagValue } from "@/app/db/schema/menu";
import {
  DashboardToast,
  flashDashboardToast,
} from "@/components/dashboard/flash-toast";
import { itemCopy, sessionCopy } from "@/lib/copy";
import {
  compressImageFile,
  uploadImageFile,
  validateImageFile,
} from "@/lib/image";
import {
  formatPriceInput,
  ITEM_DESCRIPTION_MAX,
  ITEM_TAGS,
  itemNameError,
  normalizeItemDescription,
  normalizeItemName,
  parseItemPrice,
} from "@/lib/item";
import {
  clearItemDraft,
  itemDraftKey,
  readItemDraft,
  saveItemDraft,
} from "@/lib/item-draft";
import {
  setItemUploadInProgress,
  useItemUploadInProgress,
} from "@/lib/item-upload";
import { isSafeReturnPath } from "@/lib/request-path";
import { isSessionExpired } from "@/lib/session-expired";
import { tagLabel } from "@/app/lib/public-menu/format";

export type ItemEditorInitial = {
  id?: string;
  name: string;
  description: string;
  price: string;
  isAvailable: boolean;
  tags: ItemTagValue[];
  photoUrl: string | null;
};

type Props = {
  mode: "new" | "edit";
  categoryId: string;
  published: boolean;
  initial: ItemEditorInitial;
};

type Values = {
  name: string;
  description: string;
  price: string;
  isAvailable: boolean;
  tags: ItemTagValue[];
  photoUrl: string | null;
};

type FieldErrors = {
  name?: string;
  price?: string;
  form?: string;
};

type PhotoStatus = "idle" | "compressing" | "uploading" | "error";

type PhotoState = {
  /** Object URL while compressing, public URL after upload, or saved URL. */
  preview: string | null;
  status: PhotoStatus;
  progress: number;
  error: string | null;
  /** The compressed file kept for a retry after a failed upload. */
  retryFile: File | null;
};

// A saved/discarded editor can still be restored from the Router cache when
// the owner presses Back. This short-lived marker keeps that stale draft from
// arming the discard guard again.
const RELEASED_EDITOR_KEY = "maed:item-editor-released";

/** The subset of the Navigation API's `navigate` event this guard relies on. */
type NavigateLikeEvent = Event & {
  readonly navigationType: string;
  readonly hashChange: boolean;
  readonly destination?: { readonly url: string };
};

const buttonBase =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55";
const primaryButton =
  `${buttonBase} bg-[var(--maed-accent-dark)] text-white hover:bg-[#a33218]`;
const secondaryButton =
  `${buttonBase} border-[1.5px] border-[var(--maed-border-strong)] bg-[var(--maed-surface)] text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)]`;
const dangerButton =
  `${buttonBase} bg-[var(--maed-danger-solid)] text-white hover:brightness-90`;
const ghostButton =
  `${buttonBase} bg-transparent text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)]`;
const inputClass =
  "min-h-12 w-full rounded-xl border-[1.5px] border-[var(--maed-border-strong)] bg-[var(--maed-surface)] px-3.5 py-3 text-base text-[var(--maed-coffee)] outline-none transition-colors focus:border-[var(--maed-accent)] focus:shadow-[0_0_0_3px_var(--maed-accent-light)]";

function sameTags(a: readonly ItemTagValue[], b: readonly ItemTagValue[]): boolean {
  return a.length === b.length && a.every((tag, index) => tag === b[index]);
}

function photoProgressLabel(status: PhotoStatus): string {
  return status === "compressing"
    ? itemCopy.photoPreparing
    : itemCopy.photoUploading;
}

export function ItemEditor({ mode, categoryId, published, initial }: Props) {
  const [values, setValues] = useState<Values>({ ...initial });
  const [savedValues, setSavedValues] = useState<Values>({ ...initial });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saving, setSaving] = useState(false);
  const [busyInstant, setBusyInstant] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [toast, setToast] = useState<{ message: string; error?: boolean } | null>(
    null,
  );
  const uploadInProgress = useItemUploadInProgress();
  const leavingRef = useRef(false);
  const retryRef = useRef<(() => void) | null>(null);
  const [photo, setPhoto] = useState<PhotoState>({
    preview: initial.photoUrl,
    status: "idle",
    progress: 0,
    error: null,
    retryFile: null,
  });
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const photoPreviewRef = useRef<string | null>(null);
  const photoRequestRef = useRef(0);
  const photoUrlRef = useRef(values.photoUrl);
  photoUrlRef.current = values.photoUrl;
  const photoBusy =
    photo.status === "compressing" || photo.status === "uploading";

  const categoryHref = `/dashboard/menu/${categoryId}`;
  const editorHref = initial.id
    ? `${categoryHref}/${initial.id}`
    : `${categoryHref}/new`;
  const draftKey = itemDraftKey({
    itemId: initial.id,
    categoryId,
  });
  const isDirty =
    values.name !== savedValues.name ||
    values.description !== savedValues.description ||
    values.photoUrl !== savedValues.photoUrl ||
    !sameTags(values.tags, savedValues.tags);
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;

  // Object URLs are only valid for this mount; release them on unmount.
  useEffect(
    () => () => {
      photoRequestRef.current += 1;
      if (photoPreviewRef.current) URL.revokeObjectURL(photoPreviewRef.current);
      setItemUploadInProgress(false);
    },
    [],
  );

  function replacePhotoPreview(next: string | null) {
    const previous = photoPreviewRef.current;
    if (previous && previous !== next) URL.revokeObjectURL(previous);
    photoPreviewRef.current = next?.startsWith("blob:") ? next : null;
    setPhoto((current) => ({ ...current, preview: next }));
  }

  async function uploadPhoto(file: File, requestId: number) {
    setPhoto((current) => ({
      ...current,
      status: "uploading",
      progress: 0,
      error: null,
      retryFile: file,
    }));
    setItemUploadInProgress(true);

    try {
      const url = await uploadImageFile(file, {
        field: "item-photo",
        onProgress: (percent) => {
          if (photoRequestRef.current !== requestId) return;
          setPhoto((current) => ({ ...current, progress: percent }));
        },
      });
      if (photoRequestRef.current !== requestId) return;

      setValues((current) => ({ ...current, photoUrl: url }));
      replacePhotoPreview(url);
      setPhoto((current) => ({
        ...current,
        status: "idle",
        progress: 100,
        error: null,
        retryFile: null,
      }));
    } catch {
      if (photoRequestRef.current !== requestId) return;

      // Keep the last saved photo visible: a failed upload must never look
      // like the new photo will be saved.
      replacePhotoPreview(photoUrlRef.current);
      setPhoto((current) => ({
        ...current,
        status: "error",
        progress: 0,
        error: itemCopy.photoUploadError,
        retryFile: file,
      }));
    } finally {
      if (photoRequestRef.current === requestId) {
        setItemUploadInProgress(false);
      }
    }
  }

  function handlePhotoSelect(rawFile: File) {
    const requestId = ++photoRequestRef.current;
    const validation = validateImageFile(rawFile);
    if (!validation.ok) {
      setItemUploadInProgress(false);
      replacePhotoPreview(photoUrlRef.current);
      setPhoto((current) => ({
        ...current,
        status: "error",
        progress: 0,
        error: validation.message,
        retryFile: null,
      }));
      return;
    }

    setPhoto((current) => ({
      ...current,
      status: "compressing",
      progress: 0,
      error: null,
      retryFile: null,
    }));
    setItemUploadInProgress(true);

    void compressImageFile(rawFile)
      .then((compressed) => {
        if (photoRequestRef.current !== requestId) return;
        replacePhotoPreview(URL.createObjectURL(compressed));
        void uploadPhoto(compressed, requestId);
      })
      .catch(() => {
        if (photoRequestRef.current !== requestId) return;
        replacePhotoPreview(photoUrlRef.current);
        setPhoto((current) => ({
          ...current,
          status: "error",
          progress: 0,
          error: itemCopy.photoProcessError,
          retryFile: null,
        }));
        setItemUploadInProgress(false);
      });
  }

  function retryPhotoUpload() {
    const file = photo.retryFile;
    if (!file) return;
    const requestId = ++photoRequestRef.current;
    void uploadPhoto(file, requestId);
  }

  function removePhoto() {
    ++photoRequestRef.current;
    setItemUploadInProgress(false);
    replacePhotoPreview(null);
    setPhoto({
      preview: null,
      status: "idle",
      progress: 0,
      error: null,
      retryFile: null,
    });
    setValues((current) => ({ ...current, photoUrl: null }));
    if (photoInputRef.current) photoInputRef.current.value = "";
  }

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // A fresh visit starts with a fresh guard; stale cached instances never
  // remount, so their release marker survives until the Back bounce consumes it.
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(RELEASED_EDITOR_KEY);
      if (raw && (JSON.parse(raw) as { href?: string }).href === editorHref) {
        window.sessionStorage.removeItem(RELEASED_EDITOR_KEY);
      }
    } catch {
      // Storage may be disabled; the guard still works for fresh visits.
    }
  }, [editorHref]);

  // Restore only the explicitly dirty fields after sign-in. Price and
  // availability are instant saves, so they always come from the server.
  useEffect(() => {
    // A draft may only reference a photo on this application's origin; any
    // other absolute or malformed URL is dropped by the parser.
    const draft = readItemDraft(draftKey, [window.location.origin]);
    if (!draft) return;

    // The effect runs once after hydration so server-rendered values stay
    // authoritative until the browser's draft is available.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValues((current) => ({
      ...current,
      name: draft.name,
      description: draft.description,
      photoUrl: draft.photoUrl,
      tags: draft.tags,
    }));
    replacePhotoPreview(draft.photoUrl);
    setDraftRestored(true);
  }, [draftKey]);

  useEffect(() => {
    if (!isDirty && !uploadInProgress) return;
    function warn(event: BeforeUnloadEvent) {
      if (leavingRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty, uploadInProgress]);

  // App Router back navigation does not fire beforeunload. The Navigation API
  // is the only place to stop a same-document history traversal before the
  // router commits it: a popstate listener runs after the destination has
  // already replaced this editor. Cancel a Back/Forward into a different
  // entry, ask before discarding, and leave the current URL untouched.
  useEffect(() => {
    const navigationApi = (
      window as unknown as {
        navigation?: {
          addEventListener(
            type: "navigate",
            listener: (event: NavigateLikeEvent) => void,
          ): void;
          removeEventListener(
            type: "navigate",
            listener: (event: NavigateLikeEvent) => void,
          ): void;
        };
      }
    ).navigation;
    if (!navigationApi) return;

    function onNavigate(event: NavigateLikeEvent): void {
      if (event.navigationType !== "traverse" || event.hashChange) return;
      if (leavingRef.current || !isDirtyRef.current) return;
      if (event.destination?.url === window.location.href) return;
      event.preventDefault();
      setConfirmDiscard(true);
    }

    navigationApi.addEventListener("navigate", onNavigate);
    return () => navigationApi.removeEventListener("navigate", onNavigate);
  }, []);

  // Browsers without the Navigation API fall back to popstate, restoring the
  // editor entry after the fact. A saved or discarded editor can still come
  // back from the Router cache, so the release marker bounces that stale
  // draft straight to the category.
  useEffect(() => {
    if ((window as unknown as { navigation?: unknown }).navigation) return;
    function onPopState() {
      try {
        const raw = window.sessionStorage.getItem(RELEASED_EDITOR_KEY);
        if (raw) {
          const released = JSON.parse(raw) as { href: string; at: number };
          const age = Date.now() - released.at;
          if (released.href === editorHref && age < 30_000) {
            // Ignore the popstate from our own navigation, but bounce a later
            // return to the stale editor without arming the guard again.
            if (age > 250) {
              leavingRef.current = true;
              window.location.replace(categoryHref);
            }
            return;
          }
        }
      } catch {
        // Storage may be disabled; fall through to the normal guard.
      }
      if (leavingRef.current || !isDirtyRef.current) return;
      setConfirmDiscard(true);
      window.history.pushState({ maedItemDraftGuard: true }, "", editorHref);
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [editorHref, categoryHref]);

  function showToast(message: string, error = false) {
    setToast({ message, error });
  }

  function navigateToCategory() {
    // A real document navigation replaces the editor entry, so Back never
    // re-enters a saved or discarded draft. Releasing the editor also clears
    // any restored draft: navigating away without saving discards it.
    leavingRef.current = true;
    clearItemDraft(draftKey);
    try {
      window.sessionStorage.setItem(
        RELEASED_EDITOR_KEY,
        JSON.stringify({ href: editorHref, at: Date.now() }),
      );
    } catch {
      // Storage may be disabled; the normal guard still applies on this visit.
    }
    window.location.replace(categoryHref);
  }

  function discardDraft() {
    navigateToCategory();
  }

  /** A 401 is not a save error: keep the draft, then return to sign-in. */
  function handleSessionExpired(redirectTo: string) {
    leavingRef.current = true;
    saveItemDraft(draftKey, {
      name: values.name,
      description: values.description,
      photoUrl: values.photoUrl,
      tags: values.tags,
    });
    // Defense in depth: never navigate to anything but an application-relative
    // sign-in path, even if a tampered response supplied something else.
    const target =
      isSafeReturnPath(redirectTo) && redirectTo.startsWith("/sign-in")
        ? redirectTo
        : "/sign-in";
    window.location.assign(target);
  }

  function requestClose() {
    if (saving || deleting || busyInstant) return;
    if (uploadInProgress || photoBusy) {
      showToast(itemCopy.uploadInProgress, true);
      return;
    }
    if (isDirty) {
      setConfirmDiscard(true);
      return;
    }
    navigateToCategory();
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (confirmDelete) {
        setConfirmDelete(false);
      } else if (confirmDiscard) {
        setConfirmDiscard(false);
      } else {
        requestClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // requestClose reads the current state; re-register on every render.
  });

  function toggleTag(tag: ItemTagValue) {
    setValues((current) => ({
      ...current,
      tags: current.tags.includes(tag)
        ? current.tags.filter((value) => value !== tag)
        : [...current.tags, tag],
    }));
  }

  async function savePrice(rawPrice: string) {
    if (mode !== "edit" || !initial.id) return;
    const parsed = parseItemPrice(rawPrice);
    if (!parsed.ok) {
      setErrors((current) => ({ ...current, price: parsed.message }));
      showToast(parsed.message, true);
      return;
    }

    const saved = parseItemPrice(savedValues.price);
    if (saved.ok && saved.santim === parsed.santim) {
      setValues((current) => ({
        ...current,
        price: formatPriceInput(parsed.santim),
      }));
      setErrors((current) => ({ ...current, price: undefined }));
      return;
    }

    // Optimistic: the field shows the parsed price while the request runs,
    // then rolls back to the last saved value on failure.
    const previous = savedValues.price;
    const normalized = formatPriceInput(parsed.santim);
    setValues((current) => ({ ...current, price: normalized }));
    setSavedValues((current) => ({ ...current, price: normalized }));
    setErrors((current) => ({ ...current, price: undefined, form: undefined }));
    setBusyInstant(true);

    function rollbackPrice() {
      setValues((current) => ({ ...current, price: previous }));
      setSavedValues((current) => ({ ...current, price: previous }));
      retryRef.current = () => {
        setValues((current) => ({ ...current, price: normalized }));
        void savePrice(normalized);
      };
    }

    try {
      const result = await setItemPriceAction(initial.id, normalized);
      if (isSessionExpired(result)) {
        handleSessionExpired(result.redirectTo);
        return;
      }
      if (!result.ok) {
        rollbackPrice();
        setErrors((current) => ({ ...current, price: result.error, form: result.error }));
        showToast(result.error, true);
        return;
      }
      const next = formatPriceInput(result.santim);
      setValues((current) => ({ ...current, price: next }));
      setSavedValues((current) => ({ ...current, price: next }));
      setErrors((current) => ({ ...current, price: undefined, form: undefined }));
      retryRef.current = null;
      showToast(itemCopy.priceUpdated(published));
    } catch {
      rollbackPrice();
      setErrors((current) => ({ ...current, form: itemCopy.savingError }));
      showToast(itemCopy.savingError, true);
    } finally {
      setBusyInstant(false);
    }
  }

  function handlePriceBlur() {
    void savePrice(values.price);
  }

  async function handleAvailabilityToggle() {
    const next = !values.isAvailable;
    setValues((current) => ({ ...current, isAvailable: next }));
    if (mode !== "edit" || !initial.id) return;

    setBusyInstant(true);
    try {
      const result = await setItemAvailabilityAction(initial.id, next);
      if (isSessionExpired(result)) {
        handleSessionExpired(result.redirectTo);
        return;
      }
      if (!result.ok) {
        setValues((current) => ({ ...current, isAvailable: !next }));
        retryRef.current = () => void handleAvailabilityToggle();
        setErrors((current) => ({ ...current, form: result.error }));
        showToast(result.error, true);
        return;
      }
      setSavedValues((current) => ({ ...current, isAvailable: next }));
      setErrors((current) => ({ ...current, form: undefined }));
      retryRef.current = null;
      showToast(next ? itemCopy.markedAvailable : itemCopy.markedSoldOut);
    } catch {
      setValues((current) => ({ ...current, isAvailable: !next }));
      retryRef.current = () => void handleAvailabilityToggle();
      setErrors((current) => ({ ...current, form: itemCopy.savingError }));
      showToast(itemCopy.savingError, true);
    } finally {
      setBusyInstant(false);
    }
  }

  async function saveDraft() {
    if (saving) return;
    if (uploadInProgress || photoBusy) {
      showToast(itemCopy.uploadInProgress, true);
      return;
    }

    const name = normalizeItemName(values.name);
    const nameIssue = itemNameError(name);
    const price = parseItemPrice(values.price);
    const nextErrors: FieldErrors = {};
    if (nameIssue) nextErrors.name = itemCopy.name[nameIssue];
    if (!price.ok) nextErrors.price = price.message;
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    setErrors({});
    retryRef.current = () => void saveDraft();
    const payload = {
      name,
      description: normalizeItemDescription(values.description),
      price: values.price,
      tags: values.tags,
      photoUrl: values.photoUrl,
      isAvailable: values.isAvailable,
    };

    try {
      const result = initial.id
        ? await updateItemAction(initial.id, payload)
        : await createItemAction(categoryId, payload);
      if (isSessionExpired(result)) {
        handleSessionExpired(result.redirectTo);
        return;
      }
      if (!result.ok) {
        setErrors({ [result.field ?? "form"]: result.error });
        showToast(result.error, true);
        return;
      }

      retryRef.current = null;
      clearItemDraft(draftKey);
      flashDashboardToast(itemCopy.saved(published));
      navigateToCategory();
    } catch {
      setErrors({ form: itemCopy.savingError });
      showToast(itemCopy.savingError, true);
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void saveDraft();
  }

  function retryFailedMutation() {
    const retry = retryRef.current;
    retryRef.current = null;
    setErrors({});
    if (retry) retry();
    else void saveDraft();
  }

  async function handleDelete() {
    if (!initial.id || deleting) return;
    setDeleting(true);
    try {
      const result = await deleteItemAction(initial.id);
      if (isSessionExpired(result)) {
        handleSessionExpired(result.redirectTo);
        return;
      }
      if (!result.ok) {
        setConfirmDelete(false);
        showToast(result.error, true);
        return;
      }
      clearItemDraft(draftKey);
      flashDashboardToast(itemCopy.deleted);
      navigateToCategory();
    } catch {
      setConfirmDelete(false);
      showToast(itemCopy.savingError, true);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className="-mx-5 flex min-h-[calc(100dvh-190px)] flex-col md:-mx-8 md:rounded-2xl">
      <header className="flex min-h-14 items-center gap-2 border-b border-[var(--maed-border)] px-1">
        <button
          type="button"
          onClick={requestClose}
          aria-label="Close dish editor"
          className="grid size-11 place-items-center rounded-full text-[var(--maed-coffee)] hover:bg-[var(--maed-paper-dark)]"
        >
          <X className="size-5" aria-hidden />
        </button>
        <h1 className="font-[family-name:var(--font-display)] text-[20px] font-semibold">
          {mode === "new" ? itemCopy.newTitle : itemCopy.editTitle}
        </h1>
      </header>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-1 flex-col"
      >
        <div className="flex-1 px-1 pt-4 pb-5">
          {draftRestored ? (
            <div
              role="status"
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-[var(--maed-border)] bg-[var(--maed-paper-dark)] px-3.5 py-3 text-[12.5px] leading-[1.45] text-[var(--maed-coffee-light)]"
            >
              <Info
                className="mt-px size-[17px] shrink-0 text-[var(--maed-secondary-ink)]"
                aria-hidden
              />
              <span>{sessionCopy.draftRestored}</span>
            </div>
          ) : null}

          {errors.form ? (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-[#f3c9c4] bg-[var(--maed-danger-bg)] px-3 py-2.5 text-[12.5px] leading-[1.4] text-[var(--maed-danger)]">
              <AlertCircle className="mt-px size-[17px] shrink-0" aria-hidden />
              <span>{errors.form}</span>
              <button
                type="button"
                onClick={retryFailedMutation}
                className="ml-auto font-bold underline underline-offset-2"
              >
                {itemCopy.retry}
              </button>
            </div>
          ) : null}

          <div className="mb-5">
            <div className="relative">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                disabled={photoBusy}
                aria-label={photo.preview ? itemCopy.photoChange : itemCopy.photoAdd}
                className="flex min-h-[136px] w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-[1.5px] border-dashed border-[var(--maed-border-strong)] bg-[var(--maed-paper-dark)] text-[var(--maed-muted)] transition-colors hover:border-[var(--maed-accent)] disabled:cursor-wait"
              >
                {photo.preview ? (
                  <Image
                    src={photo.preview}
                    alt=""
                    width={72}
                    height={72}
                    unoptimized
                    className="size-[72px] rounded-xl object-cover"
                  />
                ) : (
                  <Camera className="size-[25px]" aria-hidden />
                )}
                <span className="text-[13.5px] font-semibold text-[var(--maed-coffee)]">
                  {photoBusy
                    ? photoProgressLabel(photo.status)
                    : photo.preview
                      ? itemCopy.photoChange
                      : itemCopy.photoAdd}
                </span>
                <span className="text-[11.5px]">{itemCopy.photoHelper}</span>
              </button>
              {photo.preview && !photoBusy ? (
                <button
                  type="button"
                  onClick={removePhoto}
                  aria-label={itemCopy.photoRemove}
                  className="absolute top-2 right-2 grid size-11 place-items-center rounded-full bg-[var(--maed-surface)] text-[var(--maed-danger)] shadow-sm ring-1 ring-[var(--maed-border)] hover:bg-[var(--maed-danger-bg)]"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              ) : null}
            </div>
            <input
              ref={photoInputRef}
              id="item-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              aria-label="Dish photo"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) handlePhotoSelect(file);
              }}
            />
            {photoBusy ? (
              <div className="mt-2">
                <div className="mb-1 flex justify-between text-[11.5px] text-[var(--maed-muted)]">
                  <span>
                    {photoProgressLabel(photo.status)}
                  </span>
                  {photo.status === "uploading" ? (
                    <span>{photo.progress}%</span>
                  ) : null}
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--maed-border)]">
                  <div
                    className={`h-2 rounded-full bg-[var(--maed-accent)] transition-all ${
                      photo.status === "compressing" ? "w-1/3 animate-pulse" : ""
                    }`}
                    style={
                      photo.status === "uploading"
                        ? { width: `${photo.progress}%` }
                        : undefined
                    }
                  />
                </div>
              </div>
            ) : null}
            {photo.error ? (
              <div
                role="alert"
                className="mt-2 flex items-start gap-1.5 text-[12.5px] leading-[1.35] text-[var(--maed-danger)]"
              >
                <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
                <span>{photo.error}</span>
                {photo.retryFile ? (
                  <button
                    type="button"
                    onClick={retryPhotoUpload}
                    className="ml-auto font-bold underline underline-offset-2"
                  >
                    {itemCopy.retry}
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="mb-4 flex flex-col gap-1.5">
            <label htmlFor="item-name" className="text-[13px] font-semibold">
              {itemCopy.nameLabel}
            </label>
            <input
              id="item-name"
              name="name"
              value={values.name}
              onChange={(event) =>
                setValues((current) => ({ ...current, name: event.target.value }))
              }
              placeholder={itemCopy.namePlaceholder}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? "item-name-error" : undefined}
              className={inputClass}
              autoFocus={mode === "new"}
            />
            {errors.name ? (
              <span
                id="item-name-error"
                className="flex items-start gap-1.5 text-[12.5px] leading-[1.35] text-[var(--maed-danger)]"
              >
                <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
                {errors.name}
              </span>
            ) : null}
          </div>

          <div className="mb-4 flex flex-col gap-1.5">
            <label htmlFor="item-description" className="text-[13px] font-semibold">
              {itemCopy.descriptionLabel}{" "}
              <span className="font-normal text-[var(--maed-muted)]">
                {itemCopy.optional}
              </span>
            </label>
            <textarea
              id="item-description"
              name="description"
              rows={3}
              maxLength={ITEM_DESCRIPTION_MAX}
              value={values.description}
              onChange={(event) =>
                setValues((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
              placeholder={itemCopy.descriptionPlaceholder}
              className={`${inputClass} min-h-[88px] resize-y`}
            />
            <span className="text-right text-[11.5px] text-[var(--maed-muted)]">
              {values.description.length}/{ITEM_DESCRIPTION_MAX}
            </span>
          </div>

          <div className="mb-5 flex flex-col gap-1.5">
            <label htmlFor="item-price" className="text-[13px] font-semibold">
              {itemCopy.priceLabel}
            </label>
            <div className="flex items-center gap-2 rounded-xl border-[1.5px] border-[var(--maed-border-strong)] bg-[var(--maed-surface)] px-3.5 focus-within:border-[var(--maed-accent)] focus-within:shadow-[0_0_0_3px_var(--maed-accent-light)]">
              <span className="text-[13px] font-semibold text-[var(--maed-muted)]">
                ETB
              </span>
              <input
                id="item-price"
                name="price"
                inputMode="decimal"
                disabled={busyInstant}
                value={values.price}
                onChange={(event) =>
                  setValues((current) => ({ ...current, price: event.target.value }))
                }
                onBlur={handlePriceBlur}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    handlePriceBlur();
                  }
                }}
                placeholder={itemCopy.pricePlaceholder}
                aria-invalid={errors.price ? true : undefined}
                aria-describedby={errors.price ? "item-price-error" : undefined}
                className="min-h-12 min-w-0 flex-1 bg-transparent text-base outline-none"
              />
            </div>
            <p className="text-[11.5px] leading-[1.35] text-[var(--maed-muted)]">
              {itemCopy.priceHelper}
            </p>
            {errors.price ? (
              <span
                id="item-price-error"
                className="flex items-start gap-1.5 text-[12.5px] leading-[1.35] text-[var(--maed-danger)]"
              >
                <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
                {errors.price}
              </span>
            ) : null}
          </div>

          <div className="mb-5 flex flex-col gap-2">
            <span className="text-[13px] font-semibold">
              {itemCopy.tagsLabel}{" "}
              <span className="font-normal text-[var(--maed-muted)]">
                {itemCopy.optional}
              </span>
            </span>
            <div className="flex flex-wrap gap-2">
              {ITEM_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={values.tags.includes(tag)}
                  onClick={() => toggleTag(tag)}
                  className={`min-h-11 rounded-full border px-3.5 text-[12.5px] font-semibold transition-colors ${
                    values.tags.includes(tag)
                      ? "border-[var(--maed-accent)] bg-[var(--maed-accent-light)] text-[var(--maed-accent-dark)]"
                      : "border-[var(--maed-border-strong)] bg-[var(--maed-surface)] text-[var(--maed-coffee)]"
                  }`}
                >
                  {tagLabel(tag)}
                </button>
              ))}
            </div>
            <p className="text-[11.5px] leading-[1.35] text-[var(--maed-muted)]">
              {itemCopy.tagsHelper}
            </p>
          </div>

          <div className="mb-4 flex items-center gap-3 rounded-2xl border border-[var(--maed-border)] bg-[var(--maed-surface)] px-3.5 py-3">
            <div className="min-w-0 flex-1">
              <strong className="text-[13.5px]">{itemCopy.availableLabel}</strong>
              <p className="text-[11.5px] leading-[1.35] text-[var(--maed-muted)]">
                {itemCopy.availableHelper}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={values.isAvailable}
              aria-label={itemCopy.availableLabel}
              onClick={handleAvailabilityToggle}
              disabled={busyInstant}
              className="relative h-11 w-12 shrink-0"
            >
              <span
                className={`absolute top-1/2 left-1/2 block h-7 w-12 -translate-x-1/2 -translate-y-1/2 rounded-full transition-colors ${
                  values.isAvailable
                    ? "bg-[var(--maed-live-solid)]"
                    : "bg-[var(--maed-border-strong)]"
                }`}
              >
                <span
                  className={`absolute top-1 size-5 rounded-full bg-white shadow-sm transition-all ${
                    values.isAvailable ? "left-6" : "left-1"
                  }`}
                />
              </span>
            </button>
          </div>

          {mode === "edit" && initial.id ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className={`${ghostButton} w-full text-[var(--maed-danger)]`}
            >
              <Trash2 className="size-[17px]" aria-hidden />
              {itemCopy.deleteAction}
            </button>
          ) : null}
        </div>

        <footer className="sticky bottom-0 border-t border-[var(--maed-border)] bg-[var(--maed-paper)] px-1 pt-3 pb-[calc(14px+env(safe-area-inset-bottom))]">
          <button
            type="submit"
            disabled={saving || uploadInProgress || photoBusy || busyInstant}
            className={`${primaryButton} w-full`}
          >
            {saving ? (
              <>
                <span
                  className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent"
                  aria-hidden
                />
                {itemCopy.saving}
              </>
            ) : published ? (
              itemCopy.saveLive
            ) : (
              itemCopy.saveAction
            )}
          </button>
        </footer>
      </form>

      {toast ? (
        <DashboardToast message={toast.message} error={toast.error} />
      ) : null}

      {(confirmDiscard || confirmDelete) && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center">
          <button
            type="button"
            aria-label="Close"
            tabIndex={-1}
            onClick={() => {
              setConfirmDiscard(false);
              setConfirmDelete(false);
            }}
            className="absolute inset-0 bg-[rgba(31,26,23,0.46)] backdrop-blur-[2px]"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              confirmDiscard ? itemCopy.discardTitle : itemCopy.deleteTitle(values.name)
            }
            className="maed-sheet-in relative w-full max-w-lg rounded-t-[22px] bg-[var(--maed-paper)] px-5 pt-4 pb-[calc(18px+env(safe-area-inset-bottom))] shadow-[0_-16px_50px_rgba(0,0,0,0.24)]"
          >
            {confirmDiscard ? (
              <>
                <h2 className="mb-1 font-[family-name:var(--font-display)] text-[23px] font-semibold">
                  {itemCopy.discardTitle}
                </h2>
                <p className="text-[12.5px] leading-[1.45] text-[var(--maed-muted)]">
                  {itemCopy.discardBody(values.name)}
                </p>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDiscard(false)}
                    className={`${ghostButton} flex-1`}
                  >
                    {itemCopy.keepEditing}
                  </button>
                  <button
                    type="button"
                    onClick={discardDraft}
                    className={`${dangerButton} flex-1`}
                  >
                    {itemCopy.discardAction}
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2 className="mb-1 font-[family-name:var(--font-display)] text-[23px] font-semibold">
                  {itemCopy.deleteTitle(values.name)}
                </h2>
                <p className="text-[12.5px] leading-[1.45] text-[var(--maed-muted)]">
                  {itemCopy.deleteBody(published)}
                </p>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className={`${secondaryButton} flex-1`}
                  >
                    {itemCopy.cancel}
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={deleting}
                    className={`${dangerButton} flex-1`}
                  >
                    {deleting ? (
                      <span
                        className="size-4 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent"
                        aria-hidden
                      />
                    ) : null}
                    {itemCopy.deleteAction}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

