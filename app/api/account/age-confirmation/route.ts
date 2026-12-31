import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/server";
import { ageConfirmationRequired, recordAgeConfirmation } from "@/lib/auth/age-server";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const reply = (error: string, status: number) => NextResponse.json({ error }, { status, headers });

export async function POST(request: Request) {
  if (!ageConfirmationRequired()) return reply("unavailable", 404);
  // Cross-origin form posts cannot affirm the account owner's declaration.
  const origin = request.headers.get("origin");
  if (origin !== new URL(request.url).origin) return reply("forbidden", 403);
  const user = await getSessionUser();
  if (!user) return reply("unauthenticated", 401);
  if (!rateLimit(`age-confirmation:${user.id}`, 10, 60_000)) return reply("rate_limited", 429);
  let body: unknown;
  try { body = await request.json(); } catch { return reply("invalid_confirmation", 400); }
  if (!body || typeof body !== "object" || (body as { confirmed?: unknown }).confirmed !== true) {
    return reply("invalid_confirmation", 400);
  }
  if (!await recordAgeConfirmation(user)) return reply("unavailable", 503);
  return NextResponse.json({ confirmed: true }, { headers });
}
