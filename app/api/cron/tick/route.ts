import { NextResponse } from "next/server";
import { tick } from "@/lib/auto-release";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * Runs both sweeps:
 *   1. SHIPPED → DELIVERED (via tracking stub)
 *   2. DELIVERED with expired autoReleaseAt → RELEASED
 *
 * Protected by CRON_SECRET header (or Vercel's `Authorization: Bearer` cron).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const secret =
    req.headers.get("x-cron-secret") ??
    req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    url.searchParams.get("secret");

  if (!process.env.CRON_SECRET || secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const report = await tick();
  return NextResponse.json({ ok: true, ...report });
}

export const POST = GET;
