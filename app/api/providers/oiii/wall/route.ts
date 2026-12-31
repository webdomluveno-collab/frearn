import { providerAgeDenial } from "@/lib/auth/age-server";
import { getSessionUser, getSupabaseAdmin, isAdminEmail } from "@/lib/auth/server";
import { oiiiWallConfig } from "@/lib/providers/oiii/server";
import { oiiiUuid, oiiiWallUrl } from "@/lib/providers/oiii/transport";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const headers = { "cache-control": "private, no-store", "referrer-policy": "no-referrer" };
  const user = await getSessionUser();
  if (!user) return new Response("Sign in to open Oiii.", { status: 401, headers });
  const ageDenial = await providerAgeDenial(user);
  if (ageDenial) return ageDenial;
  const settings = oiiiWallConfig(new URL(req.url).hostname);
  if (!settings || (settings.scope !== "live" && !isAdminEmail(user.email)))
    return new Response("Oiii is not available.", { status: 404, headers });
  try {
    const { data, error } = await getSupabaseAdmin().rpc("ensure_oiii_identity", { p_user_id: user.id });
    if (error || typeof data !== "string" || !oiiiUuid.test(data)) throw new Error("Identity unavailable");
    return new Response(null, { status: 303, headers: { ...headers, location: oiiiWallUrl(settings.apiKey, data) } });
  } catch { return new Response("Oiii is temporarily unavailable.", { status: 503, headers }); }
}
