import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const auth = vi.hoisted(() => ({ user: vi.fn(), admin: vi.fn(), configured: vi.fn(), db: vi.fn(), noStore: vi.fn() }));
vi.mock("next/cache", () => ({ unstable_noStore: auth.noStore }));
vi.mock("@/lib/auth/server", () => ({ getSessionUser: auth.user, isAdminEmail: auth.admin, isSupabaseConfigured: auth.configured, getSupabaseAdmin: auth.db }));
import { getLatestRewards, latest500, ledgerReward, reviewReward, offerwallReward } from "./latest-rewards";
import { LatestRewards } from "@/components/admin/latest-rewards";
const at = "2026-12-22T16:23:19.812Z";
const ledger = { id: "tw", type: "offer_reward" as const, provider: "timewall", provider_transaction_id: "tx", amount_cents: 460, publisher_revenue_cents: 656, created_at: at };
beforeEach(() => { vi.resetAllMocks(); auth.user.mockResolvedValue({ id: "a", email: "admin@test.invalid" }); auth.admin.mockReturnValue(true); auth.configured.mockReturnValue(true); vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-only"); });
function setup(fail: string | null = null) {
  const data: Record<string, unknown[]> = {
    oiii_reviews: [{ trans_id: "sv", gross_units: 175000, received_at: at }],
    moneyrain_reward_reviews: [{ view_id: 1, gross_units: 7001, received_at: at }],
    provider_events: [{ id: "gg", units: "210", publisher_revenue_cents: 1, received_at: at }],
    ledger_transactions: [ledger, { ...ledger, id: "cpx", type: "survey_reward", provider: "cpx", provider_transaction_id: "101123", amount_cents: 1 }],
  };
  const queries: Record<string, Record<string, ReturnType<typeof vi.fn>>> = {};
  const db = { from: vi.fn((name: string) => {
    const q: Record<string, ReturnType<typeof vi.fn>> = {};
    for (const fn of ["select", "eq", "lte", "order", "in", "gt", "or"]) q[fn] = vi.fn(() => q);
    q.limit = vi.fn().mockResolvedValue(fail === name ? { error: { message: "private" }, data: null } : { error: null, data: data[name] });
    queries[name] = q;
    return q;
  }) };
  auth.db.mockReturnValue(db);
  return queries;
}
describe("unified reward history", () => {
  it("includes TimeWall and fractional rewards in one read-only list without wallet carry duplicates", async () => {
    const q = setup(); const result = await getLatestRewards();
    expect(result.status).toBe("ready"); if (result.status !== "ready") return;
    expect(result.rows.map(r => r.provider).sort()).toEqual(["cpx", "moneyrain", "offerwallgg", "oiii", "timewall"]);
    expect(result.rows.find(r => r.provider === "timewall")).toMatchObject({ gross: "6.56", member: "4.60" });
    expect(result.rows.find(r => r.provider === "cpx")?.kind).toBe("Bonus");
    expect(result.rows.find(r => r.provider === "oiii")?.member).toBe("0.000875");
    expect(result.rows.find(r => r.provider === "offerwallgg")?.member).toBe("0.00021");
    expect(q.ledger_transactions.or).toHaveBeenCalledWith("provider.is.null,provider.not.in.(oiii,moneyrain,offerwallgg)");
    expect(q.ledger_transactions.eq).toHaveBeenCalledWith("status", "confirmed");
    expect(q.ledger_transactions.in).toHaveBeenCalledWith("type", ["survey_reward", "offer_reward"]);
    expect(q.provider_events.eq).toHaveBeenCalledWith("event_type", "complete");
    expect(q.oiii_reviews.eq).toHaveBeenCalledWith("state", "approved");
    expect(JSON.stringify(result)).not.toContain("raw_payload");
    const html = renderToStaticMarkup(<LatestRewards result={result}/>);
    expect(html).toContain("TimeWall"); expect(html).toContain("$6.56"); expect(html).toContain("$4.60"); expect(html).toContain("All providers"); expect(html).toContain("Oiii");
  });
  it("reports incomplete source data and keeps its fallback whole-cent credits", async () => {
    const q = setup("oiii_reviews"); const result = await getLatestRewards();
    expect(result).toMatchObject({ status: "ready", unavailable: ["oiii"] });
    expect(q.ledger_transactions.or).toHaveBeenCalledWith("provider.is.null,provider.not.in.(moneyrain,offerwallgg)");
  });
  it("does not present a failed ledger read as empty earnings", async () => { setup("ledger_transactions"); expect(await getLatestRewards()).toEqual({ status: "unavailable" }); });
  it("denies unauthenticated and non-admin users before DB access", async () => { auth.admin.mockReturnValue(false); await expect(getLatestRewards()).rejects.toThrow("Forbidden"); expect(auth.db).not.toHaveBeenCalled(); });
  it("sorts across providers and limits the combined list to 500", () => {
    const old = ledgerReward({ ...ledger, created_at: "2026-12-01T00:00:00Z" });
    const latest = reviewReward("oiii", "new", 1, "2026-12-23T00:00:00Z");
    const rows = latest500([old, ...Array.from({ length: 500 }, (_, i) => ledgerReward({ ...ledger, id: String(i) })), latest]);
    expect(rows).toHaveLength(500); expect(rows[0]).toEqual(latest); expect(rows).not.toContain(old);
  });
  it("preserves precision and missing revenue instead of inventing profit", () => {
    expect(reviewReward("moneyrain", "1", 7001, at)).toMatchObject({ member: "0.000035005", gross: "0.00007001", currency: "USDT" });
    expect(ledgerReward({ ...ledger, provider: "unknown" }).gross).toBeNull();
    expect(offerwallReward({ id: "1", units: "1", publisher_revenue_cents: 0, received_at: at })).toMatchObject({ gross: "≈0.00", member: "0.000001" });
  });
});
