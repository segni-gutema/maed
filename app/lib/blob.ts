import "server-only";
import { del, list, put } from "@vercel/blob";

const STUB_FLAG = "BLOB_TEST_STUB";

/**
 * E2E runs never touch the production Blob store. The runner sets this flag
 * and removes every real Blob credential from the child process. Uploads then
 * return a deterministic URL under the app origin so tests can assert on it.
 */
export function isBlobStubbed(): boolean {
  return process.env[STUB_FLAG] === "1";
}

/**
 * Deterministic stand-in for a Vercel Blob public URL. Tests can assert this
 * exact value; the URL is not served and no network call is made.
 */
export function blobStubUrl(pathname: string): string {
  const origin = (process.env.BETTER_AUTH_URL ?? "http://localhost:3002").replace(
    /\/+$/,
    "",
  );
  return `${origin}/__e2e__/blob/${pathname.replace(/^\/+/, "")}`;
}

export type UploadPublicBlobOptions = {
  contentType?: string;
  addRandomSuffix?: boolean;
};

/**
 * Single seam for server-side uploads. When the E2E stub is active this is a
 * pure function returning a deterministic URL; otherwise it writes to Blob.
 */
export async function uploadPublicBlob(
  pathname: string,
  body: Blob | Buffer,
  options: UploadPublicBlobOptions = {},
): Promise<{ url: string }> {
  if (isBlobStubbed()) {
    return { url: blobStubUrl(pathname) };
  }

  const result = await put(pathname, body, {
    access: "public",
    addRandomSuffix: options.addRandomSuffix,
    contentType: options.contentType,
  });

  return { url: result.url };
}

/**
 * Best-effort cleanup. The E2E stub records deletions in the server log so
 * tests can prove `del()` is attempted without touching the production store.
 */
export async function deletePublicBlobs(urls: string | string[]): Promise<void> {
  if (isBlobStubbed()) {
    for (const url of Array.isArray(urls) ? urls : [urls]) {
      console.info(`[blob-stub] delete ${url}`);
    }
    return;
  }

  await del(urls);
}

/**
 * Health probe used by `/api/health`. The stub reports a healthy store without
 * calling Vercel.
 */
export async function checkBlobStore(): Promise<void> {
  if (isBlobStubbed()) {
    return;
  }

  await list({ limit: 1 });
}
