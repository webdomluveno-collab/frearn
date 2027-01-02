/** Server-only configuration switch. Database settings independently gate attribution. */
export function isReferralProgramEnabled(): boolean {
  return process.env.REFERRAL_PROGRAM_ENABLED === "true";
}

export const REFERRAL_MILESTONE_CENTS = 1000;
export const REFERRAL_REWARD_CENTS = 50;

export function parseReferralCode(value: unknown): string | null {
  return typeof value === "string" && value.length === 32 && /^[0-9a-f]{32}$/.test(value) ? value : null;
}

/**
 * Illustration / future reconciliation helper, never a ledger writer.
 * The caller must pass one referred member's eligible NET SETTLED earnings,
 * after provider reversals. In particular, do not pass aggregate member totals,
 * gross publisher revenue, pending income, or any unapproved provider earnings.
 */
export function calculateReferralMilestones(eligibleNetSettledCents: number) {
  if (!Number.isSafeInteger(eligibleNetSettledCents)) {
    throw new TypeError("Expected integer cents for one referral");
  }
  const eligible = Math.max(0, eligibleNetSettledCents);
  const completed = Math.floor(eligible / REFERRAL_MILESTONE_CENTS);
  const remainderCents = eligible % REFERRAL_MILESTONE_CENTS;
  return {
    completed,
    theoreticalRewardCents: completed * REFERRAL_REWARD_CENTS,
    remainderCents,
    centsToNext: REFERRAL_MILESTONE_CENTS - remainderCents,
  };
}
