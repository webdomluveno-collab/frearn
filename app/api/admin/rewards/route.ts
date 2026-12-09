import { NextResponse } from "next/server";
import { getSessionUser, isAdminEmail } from "@/lib/auth/server";
import { rewardRpc, RewardsError } from "@/lib/rewards/server";
import { encryptKey } from "@/lib/rewards/crypto";
import { adminAction } from "@/lib/rewards/validation";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", Vary: "Cookie" };
export async function GET() {
  const user = await getSessionUser();
  if (!user || !isAdminEmail(user.email))
    return NextResponse.json({ error: "not_found" }, { status: 404, headers });
  try {
    return NextResponse.json(
      await rewardRpc(user.id, "admin_overview", {}, true),
      { headers },
    );
  } catch {
    return NextResponse.json(
      { error: "rewards_unavailable" },
      { status: 503, headers },
    );
  }
}
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || !isAdminEmail(user.email))
    return NextResponse.json({ error: "not_found" }, { status: 404, headers });
  if (req.headers.get("origin") !== new URL(req.url).origin)
    return NextResponse.json(
      { error: "invalid_origin" },
      { status: 403, headers },
    );
  if (Number(req.headers.get("content-length") ?? 0) > 150000)
    return NextResponse.json(
      { error: "invalid_request" },
      { status: 400, headers },
    );
  try {
    const raw = await req.text();
    if (raw.length > 150000)
      return NextResponse.json(
        { error: "invalid_request" },
        { status: 400, headers },
      );
    const input = JSON.parse(raw);
    // Bound collections before Zod 3 can accumulate per-element validation issues.
    if (
      [input?.ids, input?.keys].some(
        (v) => Array.isArray(v) && v.length > 200,
      ) ||
      [
        input?.intro?.providers,
        input?.regular?.providers,
        input?.settings?.providers,
      ].some((v) => Array.isArray(v) && v.length > 5)
    )
      return NextResponse.json(
        { error: "invalid_request" },
        { status: 400, headers },
      );
    const parsed = adminAction.safeParse(input);
    if (!parsed.success)
      return NextResponse.json(
        { error: "invalid_request" },
        { status: 400, headers },
      );
    const { action, ...body } = parsed.data;
    if (action === "admin_import" && "keys" in body) {
      const keys = body.keys.map(({ key, ...metadata }) => {
        if (
          Object.values(metadata).some(
            (value) =>
              typeof value === "string" &&
              value.toUpperCase().includes(key.trim().toUpperCase()),
          )
        )
          throw new Error("key_in_public_metadata");
        return { ...metadata, ...encryptKey(key) };
      });
      if (new Set(keys.map((k) => k.fingerprint)).size !== keys.length)
        return NextResponse.json(
          { error: "duplicate_keys" },
          { status: 400, headers },
        );
      if ("preview" in body && body.preview) {
        await rewardRpc(
          user.id,
          "admin_import_preview",
          { keys: keys.map((k) => ({ fingerprint: k.fingerprint })) },
          true,
        );
        return NextResponse.json(
          {
            preview: keys.map(
              ({ fingerprint, encrypted_key, ...safe }) => safe,
            ),
            count: keys.length,
          },
          { headers },
        );
      }
      return NextResponse.json(
        await rewardRpc(user.id, action, { keys }, true),
        { headers },
      );
    }
    return NextResponse.json(await rewardRpc(user.id, action, body, true), {
      headers,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof RewardsError ? e.message : "rewards_unavailable" },
      { status: 409, headers },
    );
  }
}
