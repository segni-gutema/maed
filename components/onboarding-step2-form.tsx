"use client";

import type { Dispatch, ReactElement, SetStateAction } from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { updateVenueBrandingAction } from "@/app/onboarding/actions";
import { onboardingCopy } from "@/lib/copy";
import {
  compressImageFile,
  uploadImageFile,
  validateImageFile,
} from "@/lib/image";

type UploadStatus = "idle" | "compressing" | "uploading" | "done" | "error";

interface ImageUploadState {
  file: File | null;
  url: string | null;
  preview: string | null;
  status: UploadStatus;
  progress: number;
  error: string | null;
}

const inputClass =
  "mt-1 block w-full rounded-lg border border-[var(--maed-line,#d8cdc0)] bg-white px-3 py-2.5 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--maed-accent,#8a4b2a)]";

const EMPTY_IMAGE: ImageUploadState = {
  file: null,
  url: null,
  preview: null,
  status: "idle",
  progress: 0,
  error: null,
};

type Step2Initial = {
  logoUrl: string | null;
  coverUrl: string | null;
  address: string;
  phone: string;
  instagram: string;
};

function savedImage(url: string | null): ImageUploadState {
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

export function OnboardingStep2Form({ initial }: { initial: Step2Initial }) {
  const router = useRouter();
  const [logo, setLogo] = useState<ImageUploadState>(() =>
    savedImage(initial.logoUrl),
  );
  const [cover, setCover] = useState<ImageUploadState>(() =>
    savedImage(initial.coverUrl),
  );
  const [address, setAddress] = useState(initial.address);
  const [phone, setPhone] = useState(initial.phone);
  const [instagram, setInstagram] = useState(initial.instagram);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Revoke object URLs when they are replaced or the component unmounts.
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
  const disabled = saving || isUploading;

  function handleImageSelect(file: File, kind: "logo" | "cover"): void {
    const validation = validateImageFile(file);
    if (!validation.ok) {
      const setter = kind === "logo" ? setLogo : setCover;
      setter((prev) => ({
        ...prev,
        status: "error",
        error: validation.message,
        file: null,
        url: null,
        preview: null,
      }));
      return;
    }

    const setter: Dispatch<SetStateAction<ImageUploadState>> =
      kind === "logo" ? setLogo : setCover;
    const currentPreview = kind === "logo" ? logo.preview : cover.preview;
    setter((prev) => ({ ...prev, status: "compressing", progress: 0, error: null }));

    void compressImageFile(file).then((compressed) => {
      const preview = URL.createObjectURL(compressed);
      if (currentPreview) URL.revokeObjectURL(currentPreview);
      setter((prev) => ({
        ...prev,
        file: compressed,
        preview,
        status: "idle",
        progress: 100,
        error: null,
      }));
    });
  }

  async function uploadField(
    image: ImageUploadState,
    kind: "logo" | "cover",
    setter: Dispatch<SetStateAction<ImageUploadState>>,
  ): Promise<string | null> {
    if (!image.file) return image.url ?? null;
    setter((prev) => ({ ...prev, status: "uploading", progress: 0, error: null }));
    try {
      const url = await uploadImageFile(image.file, {
        field: kind,
        onProgress: (percent) => {
          setter((prev) => ({ ...prev, progress: percent }));
        },
      });
      setter((prev) => ({ ...prev, status: "done", progress: 100, url, error: null }));
      return url;
    } catch (error) {
      setter((prev) => ({
        ...prev,
        status: "error",
        error:
          error instanceof Error ? error.message : onboardingCopy.saveError,
      }));
      return null;
    }
  }

  async function attemptSave(): Promise<void> {
    setSaveError(null);

    const logoUrl = await uploadField(logo, "logo", setLogo);
    if (logo.file && logoUrl === null) {
      setSaveError(onboardingCopy.saveError);
      return;
    }

    const coverUrl = await uploadField(cover, "cover", setCover);
    if (cover.file && coverUrl === null) {
      setSaveError(onboardingCopy.saveError);
      return;
    }

    setSaving(true);
    try {
      const result = await updateVenueBrandingAction({
        logoUrl,
        coverUrl,
        address,
        phone,
        instagram,
      });
      if (!result.ok) {
        setSaveError(result.error);
        return;
      }
      await router.push("/onboarding/step3");
      await router.refresh();
    } catch {
      setSaveError(onboardingCopy.saveError);
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    await attemptSave();
  }

  function retryUpload(kind: "logo" | "cover"): void {
    if (kind === "logo") {
      setLogo((prev) => ({ ...prev, status: "idle", progress: 0, error: null }));
    } else {
      setCover((prev) => ({ ...prev, status: "idle", progress: 0, error: null }));
    }
    setSaveError(null);
    void attemptSave();
  }

  function clearImage(kind: "logo" | "cover"): void {
    if (kind === "logo") setLogo(EMPTY_IMAGE);
    else setCover(EMPTY_IMAGE);
  }

  const uploadProgress = Math.max(logo.progress, cover.progress);

  return (
    <main className="container-narrow flex flex-1 flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-xl rounded-2xl border border-[var(--maed-line,#d8cdc0)] bg-white p-6 shadow-sm sm:p-8">
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold sm:text-3xl">
          {onboardingCopy.step2Title}
        </h1>
        <p className="mt-2 text-sm text-[var(--maed-muted,#6b5f56)]">
          {onboardingCopy.step2Lede}
        </p>

        {saveError && (
          <div
            role="alert"
            className="mt-5 rounded-lg bg-[var(--maed-danger-bg,#fff1ef)] px-3 py-2.5 text-sm text-[var(--maed-danger,#8a2b1f)]"
          >
            {saveError}
            <button
              type="button"
              onClick={() => void attemptSave()}
              className="ml-3 underline text-sm text-[var(--maed-accent,#8a4b2a)]"
            >
              {onboardingCopy.continue}
            </button>
          </div>
        )}

        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="mt-8 space-y-6"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {imageUploadCard(
              "logo",
              onboardingCopy.logoLabel,
              logo,
              (file) => handleImageSelect(file, "logo"),
              () => clearImage("logo"),
              () => retryUpload("logo"),
            )}
            {imageUploadCard(
              "cover",
              onboardingCopy.coverLabel,
              cover,
              (file) => handleImageSelect(file, "cover"),
              () => clearImage("cover"),
              () => retryUpload("cover"),
            )}
          </div>

          <div>
            <label htmlFor="venue-address" className="block text-sm font-medium">
              {onboardingCopy.addressLabel}
            </label>
            <input
              id="venue-address"
              type="text"
              maxLength={120}
              placeholder={onboardingCopy.addressPlaceholder}
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="venue-phone" className="block text-sm font-medium">
              {onboardingCopy.phoneLabel}
            </label>
            <input
              id="venue-phone"
              type="tel"
              maxLength={30}
              placeholder={onboardingCopy.phonePlaceholder}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="venue-instagram" className="block text-sm font-medium">
              {onboardingCopy.instagramLabel}
            </label>
            <input
              id="venue-instagram"
              type="text"
              maxLength={40}
              placeholder={onboardingCopy.instagramPlaceholder}
              value={instagram}
              onChange={(event) => setInstagram(event.target.value)}
              className={inputClass}
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => router.push("/onboarding/step1")}
              className="text-sm underline text-[var(--maed-muted,#6b5f56)] hover:text-[var(--maed-accent,#8a4b2a)]"
            >
              {onboardingCopy.back}
            </button>
            <button
              type="button"
              onClick={() => router.push("/onboarding/step3")}
              disabled={disabled}
              className="rounded-lg bg-[var(--maed-line,#d8cdc0)] px-5 py-3 text-sm font-medium disabled:opacity-50"
            >
              {onboardingCopy.skipForNow}
            </button>
            <button
              type="submit"
              disabled={disabled}
              className="ml-auto rounded-lg bg-[var(--maed-accent,#8a4b2a)] px-5 py-3 text-sm font-medium text-white disabled:opacity-50"
            >
              {disabled ? onboardingCopy.uploading : onboardingCopy.continue}
            </button>
          </div>
        </form>

        {uploadProgress > 0 && uploadProgress < 100 && (
          <div className="mt-6">
            <div className="flex justify-between text-xs text-[var(--maed-muted,#6b5f56)] mb-1">
              <span>{onboardingCopy.uploading}</span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="w-full bg-[var(--maed-line,#d8cdc0)] rounded-full h-2">
              <div
                className="bg-[var(--maed-accent,#8a4b2a)] h-2 rounded-full"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

function imageUploadCard(
  kind: "logo" | "cover",
  label: string,
  image: ImageUploadState,
  onSelect: (file: File) => void,
  onClear: () => void,
  onRetry: () => void,
): ReactElement {
  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium">{label}</label>
      <div className="relative group">
        {image.preview ? (
          <>
            <img
              src={image.preview}
              alt=""
              className="w-32 h-32 object-cover rounded-lg border border-[var(--maed-line,#d8cdc0)] bg-gray-50"
            />
            <button
              type="button"
              onClick={onClear}
              className="absolute top-1 right-1 rounded-lg bg-white/90 px-2 py-0.5 text-[var(--maed-danger,#8a2b1f)] text-xs shadow-sm hover:bg-white"
            >
              Remove
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => {
                const input = document.getElementById(
                  `venue-${kind}-image`,
                ) as HTMLInputElement | null;
                input?.click();
              }}
              className="w-full h-32 rounded-lg border-2 border-dashed border-[var(--maed-line,#d8cdc0)] bg-gray-50 flex flex-col items-center justify-center gap-2 text-sm text-[var(--maed-muted,#6b5f56)] hover:border-[var(--maed-accent,#8a4b2a)] hover:text-[var(--maed-accent,#8a4b2a)]"
            >
              <span className="text-[16px]">📷</span>
              {label}
            </button>
            <input
              id={`venue-${kind}-image`}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onSelect(file);
              }}
            />
          </>
        )}
      </div>

      {image.status === "error" && (
        <div className="flex items-center gap-2">
          <p className="text-sm text-[var(--maed-danger,#8a2b1f)]">{image.error}</p>
          <button type="button" onClick={onRetry} className="underline text-xs text-[var(--maed-accent,#8a4b2a)]">
            Try again
          </button>
        </div>
      )}
      {(image.status === "uploading" || image.status === "compressing") && (
        <p className="text-xs text-[var(--maed-muted,#6b5f56)]">
          {image.progress}%
        </p>
      )}
    </div>
  );
}
