import { NextResponse } from "next/server";
import { getSessionUser, getSupabaseAdmin, isAdminEmail } from "@/lib/auth/server";
import { encryptKey } from "@/lib/rewards/crypto";
import { rewardRpc } from "@/lib/rewards/server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
const respond = (data: unknown, status = 200) =>
  NextResponse.json(data, { headers, status });

async function stock(user: string, fingerprint?: string, encrypted?: string) {
  const { data, error } = await getSupabaseAdmin().rpc("weekly_rewards_quick_stock", {
    p_actor: user,
    p_fingerprint: fingerprint ?? null,
    p_encrypted: encrypted ?? null,
  });
  if (error?.message === "duplicate_keys") return respond({ error: "duplicate" }, 409);
  return error ? respond({ error: "unavailable" }, 503) : respond(data);
}

export async function GET() {
  const user = await getSessionUser();
  if (!user || !isAdminEmail(user.email)) return respond({ error: "not_found" }, 404);
  try {
    return await stock(user.id);
  } catch {
    return respond({ error: "unavailable" }, 503);
  }
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isAdminEmail(user.email)) return respond({ error: "not_found" }, 404);
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return respond({ error: "invalid_origin" }, 403);
  if (Number(req.headers.get("content-length") ?? 0) > 256)
    return respond({ error: "invalid_key" }, 400);
  let key: string;
  try {
    const raw = await req.text();
    if (raw.length > 256) return respond({ error: "invalid_key" }, 400);
    const input = JSON.parse(raw);
    if (!input || typeof input.key !== "string" ||
        Object.keys(input).length !== 1 ||
        !/^[a-z0-9]{5}(?:-[a-z0-9]{5}){2,4}$/i.test(input.key.trim()))
      return respond({ error: "invalid_key" }, 400);
    key = input.key;
  } catch {
    return respond({ error: "invalid_key" }, 400);
  }
  try {
    // Use the existing per-admin durable request guard, without a campaign read/write.
    const guard = await rewardRpc(user.id, "guard", { action: "admin_quick_store" });
    if (guard?.error) return respond({ error: "rate_limited" }, 429);
    const { fingerprint, encrypted_key } = encryptKey(key);
    return await stock(user.id, fingerprint, encrypted_key);
  } catch (e) {
    return e instanceof Error && e.message === "rate_limited"
      ? respond({ error: "rate_limited" }, 429)
      : respond({ error: "unavailable" }, 503);
  }
}
