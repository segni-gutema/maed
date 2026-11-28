import { NextResponse } from "next/server";
import { list } from "@vercel/blob";
import { pool } from "@/app/db";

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
    await list({ limit: 1 });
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
