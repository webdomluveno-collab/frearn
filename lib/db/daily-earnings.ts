import "server-only";
import { getSupabaseAdmin, isSupabaseConfigured, type SessionUser } from "@/lib/auth/server";
import { dailyNetCents, utcDayBounds } from "@/lib/wallet/daily-goal";

/** Read from the trusted session's own ledger. Pagination avoids the 200-row
 * activity-list cap, which is not sufficient for a daily total. No mutation. */
export async function getMyDailyEarnings(user: SessionUser | null, now = new Date()): Promise<number | null> {
  if (!user || !isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  try {
    const db = getSupabaseAdmin();
    const { start, end } = utcDayBounds(now);
    let total = 0;
    const pageSize = 500;
    for (let offset = 0; offset < 10000; offset += pageSize) {
      const { data, error } = await db.from("ledger_transactions")
        .select("type,status,amount_cents,created_at")
        .eq("user_id", user.id)
        .eq("status", "confirmed")
        .in("type", ["survey_reward", "offer_reward", "reversal"])
        .gte("created_at", start).lt("created_at", end)
        .order("created_at", { ascending: true })
        .order("id", { ascending: true })
        .range(offset, offset + pageSize - 1);
      if (error || !data) return null;
      total += dailyNetCents(data, now);
      if (data.length < pageSize) return Number.isSafeInteger(total) ? Math.max(0, total) : null;
    }
    // Fail honestly if the bounded query cannot establish a full total.
    return null;
  } catch {
    return null;
  }
}
