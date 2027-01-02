/** Daily is a presentation-only personal motivation tool, never a wallet balance. */
export const DAILY_TARGETS = [50, 100, 200, 500] as const;
export type DailyTarget = (typeof DAILY_TARGETS)[number];
export const DEFAULT_DAILY_TARGET: DailyTarget = 100;

export function dailyTarget(value: unknown): DailyTarget {
  const cents = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return DAILY_TARGETS.find((target) => target === cents) ?? DEFAULT_DAILY_TARGET;
}

export function utcDayBounds(now = new Date()): { start: string; end: string } {
  const day = new Date(now);
  day.setUTCHours(0, 0, 0, 0);
  const end = new Date(day);
  end.setUTCDate(end.getUTCDate() + 1);
  return { start: day.toISOString(), end: end.toISOString() };
}

interface DailyLedgerRow { type: string; status: string; amount_cents: number; created_at: string }

/** Today’s net provider credits, with confirmed reversals; excludes referral rewards,
 * manual balance adjustments, pending rewards and withdrawals. Whole cents only.
 * Credits/chargebacks are attributed by the ledger posting date (UTC). */
export function dailyNetCents(rows: DailyLedgerRow[], now = new Date()): number {
  const { start, end } = utcDayBounds(now);
  const startMs = Date.parse(start), endMs = Date.parse(end);
  let cents = 0;
  for (const row of rows) {
    const at = Date.parse(row.created_at);
    if (row.status !== "confirmed" || !Number.isSafeInteger(row.amount_cents) ||
        !Number.isFinite(at) || at < startMs || at >= endMs) continue;
    if ((row.type === "survey_reward" || row.type === "offer_reward") && row.amount_cents > 0) cents += row.amount_cents;
    else if (row.type === "reversal" && row.amount_cents < 0) cents += row.amount_cents;
  }
  return cents;
}

export function dailyEligibleCents(rows: DailyLedgerRow[], now = new Date()): number {
  return Math.max(0, dailyNetCents(rows, now));
}
