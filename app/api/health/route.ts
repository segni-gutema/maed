import { NextResponse } from "next/server";
import { pool } from "@/app/db";
import { checkBlobStore } from "@/app/lib/blob";

export async function GET() {
  const checks: Record<string, "ok" | "error"> = {
    database: "error",
    blob: "error",
  };

  try {
    await pool.query("select 1");
    checks.database = "ok";
  } catch (error) {
    console.error("[health] database check failed", error);
    return NextResponse.json(
      { ok: false, checks, error: "database unavailable" },
      { status: 503 },
    );
  }

  try {
    await checkBlobStore();
    checks.blob = "ok";
  } catch (error) {
    console.error("[health] blob check failed", error);
    return NextResponse.json(
      { ok: false, checks, error: "blob unavailable" },
      { status: 503 },
    );
  }

  return NextResponse.json({ ok: true, checks });
}
