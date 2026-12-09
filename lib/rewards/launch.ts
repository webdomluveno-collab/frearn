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
  seats: number;
  regularSeats: number;
  regularCap: number;
  terms: string;
  regularTerms: string;
  kind?: "launch";
}
export const INTRO_TERMS =
  "Freearn Grand Opening Weekend: December 11, 2026 00:00 to December 14, 2026 00:00 exclusive, Europe/Prague. One free mystery Steam game at $5.00 of verified eligible provider earnings first recorded within this period; maximum one per member. Enrollment, reserved licensed compatible stock and manual financial reconciliation are required. Keep all normal earnings. Withdrawals do not reduce progress. No paid openings or rerolls. Earned gifts do not expire. Limited funded capacity; regional restrictions apply. Regular $10 milestones begin December 14 under separately funded weekly limits.";
