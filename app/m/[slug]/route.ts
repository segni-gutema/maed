import type { NextRequest } from "next/server";
import { menuGateResponse } from "@/app/lib/public-menu/gate";

type RouteProps = RouteContext<"/m/[slug]">;

export async function GET(
  request: NextRequest,
  { params }: RouteProps,
): Promise<Response> {
  const { slug } = await params;
  return menuGateResponse(request, slug);
}
