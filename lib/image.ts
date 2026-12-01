/**
 * Shared client-side image pipeline for onboarding branding photos.
 *
 * Reusable by item photo uploads (#12). Everything here runs in the browser;
 * none of it touches the server or the database.
 *
 * Pipeline per screen-flows §1.3 / §2.1:
 * - JPEG / PNG / WebP only, 10 MB maximum input.
 * - Client compress to ≤1600 px on the long edge as WebP, ~800 KB target.
 * - Preserve EXIF orientation; canvas encoding strips EXIF metadata.
 *
 * Uploads are initiated by the caller (on Continue only) so Skip never
 * touches Blob. `uploadImageFile` reports real upload progress (0–100).
 */

export const MAX_INPUT_BYTES = 10 * 1024 * 1024;
export const MAX_DIMENSION = 1600;
export const TARGET_MAX_BYTES = 800 * 1024;

export type ImageFileResult =
  | { ok: true }
  | { ok: false; code: "too-large" | "bad-format"; message: string };

const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ACCEPTED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

/**
 * Validates a raw user-selected file before any compression or upload.
 * Returns the approved error message for oversized or unsupported files.
 */
export function validateImageFile(file: File): ImageFileResult {
  if (file.size > MAX_INPUT_BYTES) {
    return {
      ok: false,
      code: "too-large",
      message: "File too large. Maximum 10 MB.",
    };
  }
  const typeOk =
    ACCEPTED_TYPES.has(file.type) ||
    ACCEPTED_EXTENSIONS.has(`.${file.name.split(".").pop()?.toLowerCase() ?? ""}`);
  if (!typeOk) {
    return {
      ok: false,
      code: "bad-format",
      message: "Unsupported format. Use JPEG, PNG, or WebP.",
    };
  }
  return { ok: true };
}

/** Reads the EXIF Orientation tag (0x0112) from a JPEG buffer, if present. */
function readJpegOrientation(data: Uint8Array): number | null {
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) {
    return null;
  }
  let offset = 2;
  while (offset + 4 <= data.length) {
    if (data[offset] !== 0xff) return null;
    const marker = data[offset + 1];
    // 0xFF padding bytes between markers.
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    // SOI (0xd8) / EOI (0xd9) carry no length field.
    if (marker === 0xd8 || marker === 0xd9) {
      offset += 2;
      continue;
    }
    const length = (data[offset + 2] << 8) | data[offset + 3];
    if (marker === 0xe1 && offset + 10 < data.length) {
      // APP1: "Exif\0\0" then the TIFF header.
      if (
        data[offset + 4] === 0x45 &&
        data[offset + 5] === 0x78 &&
        data[offset + 6] === 0x69 &&
        data[offset + 7] === 0x66 &&
        data[offset + 8] === 0x00 &&
        data[offset + 9] === 0x00
      ) {
        return readTiffOrientation(data, offset + 10);
      }
    }
    offset += 2 + length;
  }
  return null;
}

function get16(data: Uint8Array, off: number, little: boolean): number {
  return little
    ? data[off] | (data[off + 1] << 8)
    : (data[off] << 8) | data[off + 1];
}

function get32(data: Uint8Array, off: number, little: boolean): number {
  return little
    ? data[off] | (data[off + 1] << 8) | (data[off + 2] << 16) | (data[off + 3] << 24)
    : (data[off] << 24) | (data[off + 1] << 16) | (data[off + 2] << 8) | data[off + 3];
}

function readTiffOrientation(data: Uint8Array, tiffStart: number): number | null {
  if (tiffStart + 8 > data.length) return null;
  const endian = String.fromCharCode(data[tiffStart], data[tiffStart + 1]);
  const little = endian === "II";
  if (endian !== "II" && endian !== "MM") return null;
  if (get16(data, tiffStart + 2, little) !== 42) return null;
  const ifdOffset = tiffStart + get32(data, tiffStart + 4, little);
  if (ifdOffset + 2 > data.length) return null;
  const numEntries = get16(data, ifdOffset, little);
  for (let i = 0; i < numEntries; i++) {
    const entry = ifdOffset + 2 + i * 12;
    if (entry + 12 > data.length) break;
    if (get16(data, entry, little) !== 0x0112) continue; // Orientation tag
    const type = get16(data, entry + 2, little);
    const count = get32(data, entry + 4, little);
    const valueOffset = get32(data, entry + 8, little);
    if (type === 3 && count >= 1) {
      const addr = valueOffset < 8 ? tiffStart + valueOffset : valueOffset;
      if (addr + 2 <= data.length) return get16(data, addr, little);
    } else if (type >= 1 && type <= 8 && count >= 1) {
      // Value fits inline in the entry for the common short/byte types.
      const addr = entry + 8;
      if (addr + 2 <= data.length) return get16(data, addr, little);
    }
  }
  return null;
}

/** Canvas transform that compensates for EXIF orientation before encoding. */
function applyOrientationTransform(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  orientation: number,
): void {
  switch (orientation) {
    case 2:
      ctx.transform(-1, 0, 0, 1, width, 0);
      break;
    case 3:
      ctx.transform(-1, 0, 0, -1, width, height);
      break;
    case 4:
      ctx.transform(1, 0, 0, -1, 0, height);
      break;
    case 5:
      ctx.transform(0, 1, 1, 0, 0, 0);
      break;
    case 6:
      ctx.transform(0, 1, -1, 0, height, 0);
      break;
    case 7:
      ctx.transform(0, -1, -1, 0, height, width);
      break;
    case 8:
      ctx.transform(0, -1, 1, 0, 0, width);
      break;
    default:
      break;
  }
}

function toWebpBlob(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob ?? null),
      "image/webp",
      quality,
    );
  });
}

/**
 * Compresses a user-selected image to WebP capped at MAX_DIMENSION on the
 * long edge, targeting ~TARGET_MAX_BYTES, preserving EXIF orientation and
 * stripping EXIF metadata (canvas encoding carries no EXIF).
 *
 * Browser-only: throws a clear error outside a DOM environment.
 */
export async function compressImageFile(
  file: File,
  options: { maxDimension?: number; targetMaxBytes?: number } = {},
): Promise<File> {
  if (typeof document === "undefined" || typeof createImageBitmap === "undefined") {
    throw new Error("compressImageFile requires a browser DOM environment");
  }

  const maxDimension = options.maxDimension ?? MAX_DIMENSION;
  const targetMaxBytes = options.targetMaxBytes ?? TARGET_MAX_BYTES;

  const arrayBuffer = await file.arrayBuffer();
  const orientation = arrayBuffer.byteLength > 0 ? readJpegOrientation(new Uint8Array(arrayBuffer)) : null;
  const bitmap = await createImageBitmap(file);
  const srcWidth = bitmap.width;
  const srcHeight = bitmap.height;

  const swapped = [5, 6, 7, 8].includes(orientation ?? 0);
  let canvasWidth = swapped ? srcHeight : srcWidth;
  let canvasHeight = swapped ? srcWidth : srcHeight;

  const scale = Math.min(1, maxDimension / Math.max(canvasWidth, canvasHeight));
  canvasWidth = Math.round(canvasWidth * scale);
  canvasHeight = Math.round(canvasHeight * scale);

  const canvas = document.createElement("canvas");
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("compressImageFile: could not create canvas context");
  }

  if (orientation) {
    ctx.save();
    applyOrientationTransform(ctx, canvasWidth, canvasHeight, orientation);
  }
  ctx.drawImage(bitmap, 0, 0, canvasWidth, canvasHeight);
  if (orientation) {
    ctx.restore();
  }

  // Reduce quality until under the target byte budget.
  let quality = 0.85;
  let blob: Blob | null = null;
  for (let i = 0; i < 8; i++) {
    const candidate = await toWebpBlob(canvas, quality);
    if (!candidate) break;
    if (candidate.size <= targetMaxBytes) {
      blob = candidate;
      break;
    }
    quality = Math.max(0.5, quality - 0.05);
  }
  if (!blob) {
    blob = (await toWebpBlob(canvas, 0.5)) ?? (await toWebpBlob(canvas, 0.85));
  }
  if (!blob) {
    throw new Error("compressImageFile: failed to encode WebP");
  }

  const baseName = file.name.replace(/\.[^/.]+$/, "") || "image";
  return new File([blob], `${baseName}.webp`, {
    type: "image/webp",
    lastModified: file.lastModified,
  });
}

/** The closed set of image slots the shared upload endpoint accepts. */
export type ImageUploadField = "image" | "logo" | "cover" | "item-photo";

export type UploadProgressOptions = {
  /** Upload endpoint. Defaults to `/api/onboarding/upload`. */
  url?: string;
  /** Logical image slot used in the Blob path. */
  field?: ImageUploadField;
  /** Called with an integer 0–100 as bytes are transmitted. */
  onProgress?: (percent: number) => void;
};

/**
 * Uploads a single (already compressed) image file to the app's upload
 * endpoint, which writes it straight to Blob. Reports real upload progress
 * via `XMLHttpRequest.upload.onprogress`. Resolves with the public Blob URL.
 *
 * Browser-only.
 */
export function uploadImageFile(
  file: File,
  options: UploadProgressOptions = {},
): Promise<string> {
  if (typeof XMLHttpRequest === "undefined" || typeof FormData === "undefined") {
    return Promise.reject(new Error("uploadImageFile requires a browser environment"));
  }
  const uploadUrl = options.url ?? "/api/onboarding/upload";
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append("file", file);
    if (options.field) {
      formData.append("field", options.field);
    }
    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable && options.onProgress) {
        options.onProgress(Math.round((event.loaded / event.total) * 100));
      }
    });
    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText ?? "{}").url as string);
        } catch {
          reject(new Error("Upload returned an invalid response"));
        }
      } else {
        let message = `Upload failed (HTTP ${xhr.status})`;
        try {
          const body = JSON.parse(xhr.responseText ?? "{}");
          if (body.error) message = String(body.error);
        } catch {}
        reject(new Error(message));
      }
    });
    xhr.addEventListener("error", () => reject(new Error("Upload failed")));
    xhr.addEventListener("abort", () => reject(new Error("Upload aborted")));
    xhr.open("POST", uploadUrl);
    xhr.send(formData);
  });
}
