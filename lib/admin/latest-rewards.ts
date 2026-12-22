import "server-only";
import { unstable_noStore as noStore } from "next/cache";
import { getSessionUser, getSupabaseAdmin, isAdminEmail, isSupabaseConfigured } from "@/lib/auth/server";
import { z } from "zod";

const LIMIT = 500;
const date = z.string().refine(value => Number.isFinite(Date.parse(value)));
const int = z.number().int().safe();
const ledgerSchema = z.object({ id: z.string(), provider: z.string().nullable(), provider_transaction_id: z.string().nullable(), type: z.enum(["survey_reward", "offer_reward"]), amount_cents: int.positive(), publisher_revenue_cents: int, created_at: date });
const oiiiSchema = z.object({ trans_id: z.string(), gross_units: int.positive(), received_at: date });
const moneyrainSchema = z.object({ view_id: int.positive(), gross_units: int.positive(), received_at: date });
const offerwallSchema = z.object({ id: z.string(), units: z.string().regex(/^[1-9]\d{0,10}$/), publisher_revenue_cents: int.nonnegative(), received_at: date });
export type RewardRow = { id: string; provider: string; kind: string; recordedAt: string; gross: string | null; member: string; currency: "USD" | "USDT" };
export type RecentRewards = { status: "ready"; rows: RewardRow[]; unavailable: string[] } | { status: "unavailable" };

// Amounts are for display only. Preserve fractional rewards without rounding to cents.
function decimal(units: bigint, places: number): string {
  const scale = BigInt(10) ** BigInt(places);
  return (units / scale).toString() + "." + (units % scale).toString().padStart(places, "0").replace(/0+$/, "").padEnd(2, "0");
}
const dollars = (c: number) => decimal(BigInt(c), 2);
export function ledgerReward(row: z.infer<typeof ledgerSchema>): RewardRow {
  const provider = row.provider ?? "unattributed";
  const kind = provider === "cpx" && /^(101|121)/.test(row.provider_transaction_id ?? "") ? "Bonus" : row.type === "survey_reward" ? "Survey reward" : "Offer / task reward";
  const known = ["cpx", "adgem", "timewall"].includes(provider) && row.provider_transaction_id && row.publisher_revenue_cents >= 0;
  return { id: row.id, provider, kind, recordedAt: row.created_at, gross: known ? dollars(row.publisher_revenue_cents) : null, member: dollars(row.amount_cents), currency: "USD" };
}
export function reviewReward(provider: "oiii" | "moneyrain", id: string, units: number, at: string): RewardRow {
  return { id: `${provider}:${id}`, provider, kind: provider === "oiii" ? "Survey / bonus" : "Paid ad", recordedAt: at, gross: decimal(BigInt(units), 8), member: decimal(BigInt(units) * BigInt(5), 9), currency: provider === "moneyrain" ? "USDT" : "USD" };
}
export function offerwallReward(row: z.infer<typeof offerwallSchema>): RewardRow {
  return { id: `offerwallgg:${row.id}`, provider: "offerwallgg", kind: "Offer / task reward", recordedAt: row.received_at, gross: `≈${dollars(row.publisher_revenue_cents)}`, member: decimal(BigInt(row.units), 6), currency: "USD" };
}
export function latest500(rows: RewardRow[]): RewardRow[] {
  return [...rows].sort((a,b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt) || a.id.localeCompare(b.id)).slice(0, LIMIT);
}
/** Both admin screens use this bounded read. Source reviews/fractional events replace their
 * corresponding wallet carry credits; adding both would count the same reward twice.
 * No raw callback payload, email, user identifier or balance is delivered to the UI. */
export async function getLatestRewards(): Promise<RecentRewards> {
  noStore();
  const user = await getSessionUser();
  if (!user || !isAdminEmail(user.email)) throw new Error("Forbidden");
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return { status: "unavailable" };
  try {
    const db = getSupabaseAdmin();
    const asOf = new Date().toISOString();
    const [o, m, g] = await Promise.allSettled([
      db.from("oiii_reviews").select("trans_id,gross_units,received_at").eq("state", "approved").lte("reviewed_at", asOf).lte("received_at", asOf).order("received_at", { ascending: false }).order("trans_id").limit(LIMIT),
      db.from("moneyrain_reward_reviews").select("view_id,gross_units,received_at").eq("state", "approved").lte("reviewed_at", asOf).lte("received_at", asOf).order("received_at", { ascending: false }).order("view_id").limit(LIMIT),
      db.from("provider_events").select("id,units:raw_payload->>units4,publisher_revenue_cents,received_at").eq("provider", "offerwallgg").eq("processing_status", "processed").eq("event_type", "complete").lte("received_at", asOf).order("received_at", { ascending: false }).order("id").limit(LIMIT),
    ] as const);
    const read = <T>(result: PromiseSettledResult<{ data: unknown; error: unknown }>, schema: z.ZodType<T>): T[] | null => {
      if (result.status !== "fulfilled" || result.value.error) return null;
      const parsed = z.array(schema).safeParse(result.value.data);
      return parsed.success ? parsed.data : null;
    };
    const oiii = read(o, oiiiSchema), moneyrain = read(m, moneyrainSchema), offerwall = read(g, offerwallSchema);
    const available = [["oiii", oiii], ["moneyrain", moneyrain], ["offerwallgg", offerwall]] as const;
    const replaced = available.filter(([, rows]) => rows !== null).map(([provider]) => provider);
    let query = db.from("ledger_transactions").select("id,provider,provider_transaction_id,type,amount_cents,publisher_revenue_cents,created_at")
      .eq("status", "confirmed").in("type", ["survey_reward", "offer_reward"]).gt("amount_cents", 0).lte("created_at", asOf);
    if (replaced.length) query = query.or(`provider.is.null,provider.not.in.(${replaced.join(",")})`);
    const { data, error } = await query.order("created_at", { ascending: false }).order("id").limit(LIMIT);
    if (error) return { status: "unavailable" };
    const ledger = z.array(ledgerSchema).parse(data);
    return { status: "ready", unavailable: available.filter(([, rows]) => rows === null).map(([provider]) => provider), rows: latest500([
      ...ledger.map(ledgerReward),
      ...(oiii ?? []).map(r => reviewReward("oiii", r.trans_id, r.gross_units, r.received_at)),
      ...(moneyrain ?? []).map(r => reviewReward("moneyrain", String(r.view_id), r.gross_units, r.received_at)),
      ...(offerwall ?? []).map(offerwallReward),
    ]) };
  } catch { return { status: "unavailable" }; }
}
