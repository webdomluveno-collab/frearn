/** Public examples are only published as a cohort of at least five accounts. */
export const MIN_PAYOUT_EXAMPLES = 5;
export const MAX_PAYOUT_EXAMPLES = 12;
export const PAYOUT_EXAMPLE_CACHE_SECONDS = 3600;

/** Internal projection only; member identifiers must never leave the server. */
export type PayoutExampleRow = { user_id: unknown; amount_cents: unknown };

export function anonymizePayoutExamples(rows: readonly PayoutExampleRow[]): number[] {
  const members = new Set<string>();
  const amounts: number[] = [];
  for (const row of rows) {
    if (typeof row.user_id !== 'string' || !row.user_id || members.has(row.user_id)) continue;
    if (typeof row.amount_cents !== 'number' || !Number.isSafeInteger(row.amount_cents) || row.amount_cents <= 0) continue;
    members.add(row.user_id);
    amounts.push(row.amount_cents);
    if (amounts.length >= MAX_PAYOUT_EXAMPLES) break;
  }
  // Omit entirely if privacy threshold fails. Do not retain time order.
  return amounts.length >= MIN_PAYOUT_EXAMPLES ? amounts.sort((a, b) => a - b) : [];
}
