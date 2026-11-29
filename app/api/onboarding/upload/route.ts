import "server-only";

import { NextResponse } from "next/server";
import { headers } from "next/headers";

import { getSession, getOwnedVenue } from "@/app/lib/guards";
import { uploadPublicBlob } from "@/app/lib/blob";
import { validateImageFile } from "@/lib/image";

/**
 * Single upload seam for onboarding branding photos (reusable by item photos
 * in #12). The client sends a single compressed image as `file` (optionally
 * tagged with `field`); we write it straight to Blob and return the public
 * URL. No image is staged on the app server.
 *
 * Protected: only the venue's owner may upload, and the venue is resolved
 * from the session so callers cannot target another venue's path.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const owned = await getOwnedVenue(session.user.id);
  if (!owned) {
    return NextResponse.json({ error: "No venue" }, { status: 403 });
  }

  const formData = await request.formData();
  const file = formData.get("file");
  const field = String(formData.get("field") ?? "image");

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const validation = validateImageFile(file);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.message }, { status: 400 });
  }

  const safeField = field.replace(/[^a-z0-9_-]/gi, "_") || "image";
  const pathname = `venues/${owned.id}/${safeField}-${Date.now()}.webp`;

  const { url } = await uploadPublicBlob(pathname, file, {
    contentType: "image/webp",
    addRandomSuffix: false,
  });

  return NextResponse.json({ url });
}
