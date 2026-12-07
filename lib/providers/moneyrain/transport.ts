import { createHmac, timingSafeEqual } from "node:crypto";

const AD_TYPES = new Set(["ptc", "autosurf", "youtube", "leadsleap", "hourly"]);
export const moneyRainToken = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![\s\S])/i;
export const moneyRainViewId = /^[1-9]\d{0,15}(?![\s\S])/;
export type MoneyRainConfig = {publisher:number,site:string,secret:string};
export type MoneyRainEvent = {viewId:string,uid:string,kind:string,units:string};

export function moneyRainConfig(env: Record<string,string|undefined>) : MoneyRainConfig | null {
  const publisher = Number(env.MONEYRAIN_PUBLISHER_ID);
  const site = env.MONEYRAIN_SITE ?? "";
  const secret = env.MONEYRAIN_POSTBACK_SECRET ?? "";
  // Live and staging placements must be distinct. The server verifies the database and host.
  if (!Number.isSafeInteger(publisher) || publisher <= 0 || (site !== "freearn-live" && site !== "freearn-stage") ||
    secret.length < 32 || secret.trim() !== secret) return null;
  return {publisher,site,secret};
}

export function makeMoneyRainWall(config: MoneyRainConfig, uid: string) {
  if (!moneyRainToken.test(uid)) throw new TypeError("Invalid tracking ID");
  const url = new URL("https://offerwall.moneyrain.top/wall.php");
  url.search = new URLSearchParams({pub:String(config.publisher),site:config.site,uid}).toString();
  return url;
}

export function parseMoneyRain(raw: Uint8Array, header: string | null, cfg: MoneyRainConfig):
  {status:200,event:MoneyRainEvent} | {status:400|403|413|422,event:null} {
  if (raw.byteLength > 8192) return {status:413,event:null};
  const match = /^sha256=([a-f0-9]{64})(?![\s\S])/i.exec(header ?? "");
  if (!match || !timingSafeEqual(Buffer.from(match[1],"hex"),createHmac("sha256",cfg.secret).update(raw).digest()))
    return {status:403,event:null};
  let p;
  try { p = JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(raw)); } catch { return {status:400,event:null}; }
  if (!p || p.publisher_id !== cfg.publisher || p.site !== cfg.site || p.event !== "reward.completed" || p.status !== "completed" ||
    !Number.isSafeInteger(p.view_id) || p.view_id <= 0 || typeof p.external_uid !== "string" ||
    !moneyRainToken.test(p.external_uid) || !AD_TYPES.has(p.ad_type) || typeof p.reward_usdt !== "string")
    return {status:422,event:null};
  const decimal = /^(0|[1-9]\d{0,2})(?:\.(\d{1,8}))?(?![\s\S])/.exec(p.reward_usdt);
  if (!decimal) return {status:422,event:null};
  const units=BigInt(decimal[1]+(decimal[2]??"").padEnd(8,"0"));
  if (units <= BigInt(0) || units > BigInt(10_000_000_000)) return {status:422,event:null};
  return {status:200,event:{viewId:String(p.view_id),uid:p.external_uid.toLowerCase(),kind:p.ad_type,units:String(units)}};
}

export async function boundedBody(req: Request): Promise<Uint8Array | null> {
  const reader = req.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const buffer = new Uint8Array(8192);
  let length = 0;
  while (true) {
    const {value,done}=await reader.read();
    if (done) return buffer.subarray(0,length);
    if (length+value.byteLength>buffer.byteLength) { await reader.cancel(); return null; }
    buffer.set(value,length);
    length+=value.byteLength;
  }
}
