import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/server";
import { decryptKey } from "@/lib/rewards/crypto";
import { rewardsEnabled, rewardRpc, RewardsError } from "@/lib/rewards/server";
import { userAction } from "@/lib/rewards/validation";
export const dynamic = "force-dynamic";
const headers = {
  "Cache-Control": "private, no-store, max-age=0",
  Pragma: "no-cache",
  Vary: "Cookie",
  "X-Content-Type-Options": "nosniff",
};
export async function GET() {
  if (!rewardsEnabled())
    return NextResponse.json({ error: "not_found" }, { status: 404, headers });
  const user = await getSessionUser();
  if (!user)
    return NextResponse.json(
      { error: "authentication_required" },
      { status: 401, headers },
    );
  try {
    return NextResponse.json(await rewardRpc(user.id, "summary"), { headers });
  } catch {
    return NextResponse.json(
      { error: "rewards_unavailable" },
      { status: 503, headers },
    );
  }
}
export async function POST(req: Request) {
  if (!rewardsEnabled())
    return NextResponse.json({ error: "not_found" }, { status: 404, headers });
  const user = await getSessionUser();
  if (!user)
    return NextResponse.json(
      { error: "authentication_required" },
      { status: 401, headers },
    );
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return NextResponse.json(
      { error: "invalid_origin" },
      { status: 403, headers },
    );
  if (Number(req.headers.get("content-length") ?? 0) > 10000)
    return NextResponse.json(
      { error: "invalid_request" },
      { status: 400, headers },
    );
  try {
    const parsed = userAction.safeParse(await req.json());
    if (!parsed.success)
      return NextResponse.json(
        { error: "invalid_request" },
        { status: 400, headers },
      );
    const { action, ...data } = parsed.data;
    const result = await rewardRpc(user.id, action, data);
    return NextResponse.json(
      action === "reveal" ? { key: decryptKey(result.encrypted_key) } : result,
      { headers },
    );
  } catch (e) {
    const error = e instanceof RewardsError ? e.message : "rewards_unavailable";
    return NextResponse.json(
      { error },
      { status: error === "rate_limited" ? 429 : 409, headers },
    );
  }
}
