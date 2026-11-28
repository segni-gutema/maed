import { NextResponse } from "next/server";
import { checkSlugAvailability } from "@/app/lib/slug-availability";

export async function GET(request: Request): Promise<NextResponse> {
  const slug = new URL(request.url).searchParams.get("slug") ?? "";
  const result = await checkSlugAvailability(slug);

  return NextResponse.json(result, {
    headers: { "cache-control": "no-store" },
  });
}
