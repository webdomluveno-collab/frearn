export const LAUNCH_START = "2026-12-10T23:00:00.000Z";
export const LAUNCH_END = "2026-12-13T23:00:00.000Z";
export interface LaunchPromotion {
  name: string;
  start: string;
  end: string;
  serverTime: string;
  phase: "upcoming" | "active";
  milestone: number;
  cap: number;
  terms: string;
  regularTerms: string;
  kind?: "launch";
}
export const INTRO_TERMS =
  "Freearn Grand Opening Weekend: December 11, 2026 00:00 to December 14, 2026 00:00 exclusive, Europe/Prague. One free mystery Steam game at $5.00 of verified eligible provider earnings first recorded within this period; maximum one per member. Join and accept the current terms to participate. Your normal earnings stay yours; withdrawals do not reduce progress. Rewards are subject to eligibility verification and approval. Fulfillment may take additional time when compatible games need replenishing. Earned rewards do not expire, including during a pause. New participation may pause; previously accepted rewards remain valid. Region restrictions apply. No purchase, paid openings or rerolls. Approved rewards are prepared in the order they were recognized, with region compatibility taken into account. Regular $10 weekly milestones begin December 14.";
