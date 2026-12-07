import "server-only";
import { getSupabaseAdmin, isSupabaseConfigured } from "@/lib/auth/server";
import { moneyRainConfig } from "./transport";

export function moneyRainScope(host: string | null, env: Record<string,string|undefined> = process.env) {
  const name=host?.toLowerCase() ?? "";
  let dbHost:string;
  try { dbHost=new URL(env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname; } catch { return false; }
  if (env.MONEYRAIN_SITE==="freearn-live")
    return name==="freearn.online" && dbHost==="trdawtkflhcuyfrdgywy.supabase.co";
  return env.MONEYRAIN_SITE==="freearn-stage" &&
    /^deploy-preview-[1-9]\d*--freearnofficial\.netlify\.app$/.test(name) &&
    name===env.MONEYRAIN_STAGE_HOST && dbHost==="zcjucalejuuxgugwzcuw.supabase.co";
}
export const moneyRainReviewReady = (host: string | null) =>
  moneyRainScope(host) && isSupabaseConfigured() && Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
export function moneyRainReceiverConfig(host: string | null) {
  return process.env.MONEYRAIN_POSTBACK_ENABLED === "true" && moneyRainReviewReady(host)
    ? moneyRainConfig(process.env) : null;
}
export function moneyRainWallConfig(host: string | null) {
  return process.env.MONEYRAIN_WALL_ENABLED === "true" ? moneyRainReceiverConfig(host) : null;
}
export function canReleaseMoneyRain(host: string | null) {
  return process.env.MONEYRAIN_MANUAL_RELEASE_ENABLED === "true" && moneyRainReviewReady(host);
}
export function formatMoneyRainShare(grossUnits: bigint) {
  // Gross is expressed in 10^-8 USDT, each party receives that many half units.
  const value = (grossUnits * BigInt(5)).toString().padStart(10,"0");
  return value.slice(0,-9) + "." + value.slice(-9);
}

export async function getMoneyRainPending(userId: string): Promise<{count:number,share:string} | null> {
  const db = getSupabaseAdmin();
  const identity = await db.from("moneyrain_identities").select("external_uid").eq("user_id",userId).maybeSingle();
  if (identity.error) return null;
  if (!identity.data) return {count:0,share:"0.000000000"};
  const result = await db.from("moneyrain_reward_reviews").select("gross_units",{count:"exact"})
    .eq("external_uid",identity.data.external_uid).eq("state","pending").limit(1000);
  if (result.error || result.count !== result.data.length) return null;
  const total = result.data.reduce((sum,row) => sum + BigInt(row.gross_units),BigInt(0));
  return {count:result.data.length,share:formatMoneyRainShare(total)};
}
