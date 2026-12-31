import { providerAgeDenial } from "@/lib/auth/age-server";
import { getSessionUser, getSupabaseAdmin } from "@/lib/auth/server";
import { moneyRainWallConfig } from "@/lib/providers/moneyrain/server";
import { makeMoneyRainWall, moneyRainToken } from "@/lib/providers/moneyrain/transport";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const safe = {"cache-control":"private, no-store","referrer-policy":"no-referrer"};
  const user = await getSessionUser();
  if (!user) return new Response("Sign in to open MoneyRain.",{status:401,headers:safe});
  const ageDenial = await providerAgeDenial(user);
  if (ageDenial) return ageDenial;
  const config = moneyRainWallConfig(new URL(req.url).hostname);
  if (!config) return new Response("MoneyRain is not available.",{status:404,headers:safe});
  try {
    const {data,error} = await getSupabaseAdmin().rpc("ensure_moneyrain_identity",{p_user_id:user.id});
    if (error || typeof data !== "string" || !moneyRainToken.test(data)) throw new Error("Identity unavailable");
    return new Response(null,{status:303,headers:{...safe,location:makeMoneyRainWall(config,data).toString()}});
  } catch {
    return new Response("MoneyRain is temporarily unavailable.",{status:503,headers:safe});
  }
}
