import { getSupabaseAdmin } from "@/lib/auth/server";
import { moneyRainReceiverConfig } from "@/lib/providers/moneyrain/server";
import { boundedBody, parseMoneyRain } from "@/lib/providers/moneyrain/transport";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply=(status:number,text:string)=>new Response(text,{status,headers:{"cache-control":"no-store","content-type":"text/plain; charset=utf-8"}});
export async function POST(req: Request) {
  const config = moneyRainReceiverConfig(new URL(req.url).hostname);
  if (!config) return reply(503,"unavailable");
  try {
    const bytes=await boundedBody(req);
    if (!bytes) return reply(413,"too large");
    const result=parseMoneyRain(bytes,req.headers.get("x-moneyrain-signature"),config);
    if (!result.event) return reply(result.status,"rejected");
    const {viewId,uid,kind,units}=result.event;
    const {data,error}=await getSupabaseAdmin().rpc("record_moneyrain_reward",{
      p_view_id:viewId,p_external_uid:uid,p_ad_type:kind,p_gross_units:units});
    if (error) return reply(503,"unavailable");
    if (data==="pending" || data==="duplicate") return reply(200,"ok");
    if (data==="conflict") return reply(409,"conflict");
    return reply(422,"rejected");
  } catch {
    return reply(503,"unavailable");
  }
}
