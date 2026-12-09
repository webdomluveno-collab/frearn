export interface Rules {
  fulfillment_model?: "flexible";
  enabled: boolean;
  timezone: string;
  milestone_cents: number;
  user_cap: number;
  capacity: number;
  budget_cents: number;
  providers: string[];
  require_settlement: boolean;
  fulfillment: "manual" | "automatic";
  leaderboard: boolean;
  terms: string;
}
export const DEFAULT_RULES: Rules = {
  enabled: false,
  timezone: "Europe/Prague",
  milestone_cents: 1000,
  user_cap: 4,
  capacity: 5,
  budget_cents: 0,
  providers: ["cpx", "timewall", "theoremreach", "offerwallgg", "moneyrain"],
  require_settlement: true,
  fulfillment: "manual",
  leaderboard: false,
  terms:
    "One free mystery Steam game per $10 of verified eligible weekly earnings, up to 4 games. Enrollment, eligibility verification and approval required. Fulfillment may take additional time when compatible games need replenishing. New participation may pause, but earned rewards remain valid. Approved rewards are prepared in the order they were recognized, with region compatibility taken into account. Earnings remain yours. Unlocked rewards do not expire. Games have equal allocation priority; no rarity tiers. Region restrictions apply. No purchase or paid reroll.",
};
export interface Entitlement {
  id: string;
  milestone: number;
  claimed: boolean;
  disputed: boolean;
  stock: boolean;
}
export interface Entry {
  id: string;
  period_id: string;
  start: string;
  end: string;
  settings: Rules;
  confirmed_cents: number;
  pending_cents: number;
  reconciled_cents: number;
  released: boolean;
  entitlements: Entitlement[];
}
export interface Game {
  id: string;
  entitlement: string;
  title: string;
  appId: number | null;
  artwork: string | null;
  region: string;
  instructions: string;
  claimed: string;
  week: string;
  milestone: number;
  reported: boolean;
  disputed: boolean;
}
export interface RewardSummary {
  launch?: import("./launch").LaunchPromotion | null;
  serverTime: string;
  period: {
    id: string;
    start: string;
    end: string;
    settings: Rules;
    paused: boolean;
    seats?: number;
    accepting?: boolean;
  } | null;
  entries: Entry[];
  collection: Game[];
  member: { public_name: string; leaderboard: boolean };
  blocked: boolean;
  goals: {
    id: string;
    name: string;
    target_cents: number;
    icon: "game" | "gift" | "wallet" | "leaf";
    progress: number;
  }[];
  leaderboard: {
    name: string;
    cents: number;
    milestones: number;
    you: boolean;
    rank: number;
  }[];
  boards?: { period: string; rows: RewardSummary["leaderboard"] }[];
  pool: {
    title: string;
    app_id: number | null;
    artwork: string | null;
    region: string;
  }[];
}
export function milestoneState(
  entry: Entry,
  milestone: number,
  blocked = false,
) {
  const t = entry.entitlements.find((t) => t.milestone === milestone);
  if (t?.claimed) return "Claimed";
  if (t?.disputed || (t && blocked)) return "Under review";
  if (t) {
    if (
      entry.settings.require_settlement &&
      entry.reconciled_cents < milestone * entry.settings.milestone_cents
    )
      return "Being verified";
    if (entry.settings.fulfillment === "manual" && !entry.released)
      return "Being verified";
    return t.stock ? "Ready to claim" : "Your game is being prepared";
  }
  if (
    entry.confirmed_cents + entry.pending_cents >=
    milestone * entry.settings.milestone_cents
  )
    return "Pending verification";
  return entry.confirmed_cents >
    (milestone - 1) * entry.settings.milestone_cents
    ? "In progress"
    : "Locked";
}
export const dollars = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    cents / 100,
  );
