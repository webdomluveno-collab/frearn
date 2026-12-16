import "server-only";
import { getSupabaseAdmin, type SessionUser } from "@/lib/auth/server";
import { fractionalAmount, type FractionalReward } from "@/lib/wallet/fractional";

const limit = 1000;

/** Trusted session only. Never transfer raw provider events or identity data to the client. */
export async function getMyFractionalRewards(user: SessionUser | null): Promise<FractionalReward[]> {
  if (!user || !process.env.SUPABASE_SERVICE_ROLE_KEY) return [];
  const db = getSupabaseAdmin();
  const oiii = db.from("oiii_reviews")
    .select("gross_units, oiii_identities!inner(user_id)", { count: "exact" })
    .eq("oiii_identities.user_id", user.id)
    // Keep the accounting basis unchanged while an operator reviews a reversal.
    .in("state", ["approved", "reversal_pending"]).limit(limit);
  const moneyRain = db.from("moneyrain_reward_reviews")
    .select("gross_units, moneyrain_identities!inner(user_id)", { count: "exact" })
    .eq("moneyrain_identities.user_id", user.id).eq("state", "approved").limit(limit);
  const offerwall = db.from("provider_events")
    .select("units:raw_payload->>units4", { count: "exact" })
    .eq("user_id", user.id).eq("provider", "offerwallgg").eq("processing_status", "processed")
    .in("event_type", ["complete", "reversal"]).not("raw_payload->>units4", "is", null).limit(limit);

  const [o, m, g] = await Promise.allSettled([oiii, moneyRain, offerwall] as const);
  const rewards: FractionalReward[] = [];
  if (o.status === "fulfilled" && o.value.data && o.value.count === o.value.data.length) {
    const amount = fractionalAmount(o.value.data.map(row => row.gross_units), BigInt(2_000_000), 9, BigInt(5));
    if (amount) rewards.push({ provider: "Oiii", amount });
  }
  if (m.status === "fulfilled" && m.value.data && m.value.count === m.value.data.length) {
    const amount = fractionalAmount(m.value.data.map(row => row.gross_units), BigInt(2_000_000), 9, BigInt(5));
    if (amount) rewards.push({ provider: "MoneyRain", amount });
  }
  if (g.status === "fulfilled" && g.value.data && g.value.count === g.value.data.length) {
    const amount = fractionalAmount(g.value.data.map(row => row.units), BigInt(10_000), 6);
    if (amount) rewards.push({ provider: "Offerwall.GG", amount });
  }
  return rewards;
}
