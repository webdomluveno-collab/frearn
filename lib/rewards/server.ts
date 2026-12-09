import "server-only";
import { unstable_noStore } from "next/cache";
import { getSupabaseAdmin } from "@/lib/auth/server";
import type { RewardSummary } from "./model";
export function rewardsEnabled() {
  return process.env.WEEKLY_REWARDS_ENABLED === "true";
}
export class RewardsError extends Error {}
export async function rewardRpc(
  user: string | null,
  action: string,
  data: unknown = {},
  admin = false,
) {
  const db = getSupabaseAdmin();
  if (user && action !== "guard") {
    const guard = await db.rpc("weekly_rewards_api", {
      p_user: user,
      p_action: "guard",
      p_data: { action },
      p_admin: false,
    });
    if (guard.error) throw new RewardsError("rewards_unavailable");
    if (guard.data?.error) throw new RewardsError("rate_limited");
  }
  const { data: result, error } = await db.rpc("weekly_rewards_api", {
    p_user: user,
    p_action: action,
    p_data: data,
    p_admin: admin,
  });
  // Only allow known business errors out. Never log database response/body/inventory.
  if (error) {
    const known = [
      "not_found",
      "account_review",
      "capacity_reached",
      "awaiting_stock",
      "campaign_paused",
      "accept_current_terms",
      "awaiting_reconciliation",
      "awaiting_release",
      "budget_exceeded",
      "key_unavailable",
      "next_period_only",
      "monday_required",
      "resume_next_period",
      "invalid_reconciliation",
      "reserved_or_issued_key",
      "funded_key_requires_replacement",
      "replacement_unavailable",
      "reserved_key_required",
      "report_required",
      "timezone_locked_after_configuration",
      "duplicate_keys",
      "launch_setup_closed",
      "launch_already_configured",
      "invalid_launch_rules",
      "invalid_regular_rules",
      "invalid_launch_period",
      "launch_unavailable",
      "intro_not_funded",
      "regular_not_funded",
      "replacement_stock_required",
      "replacement_budget_required",
      "explicit_approval_required",
      "protected_replacement_stock",
      "invalid_flexible_period",
      "funding_required",
      "invalid_funding",
      "estimate_immutable",
      "verified_funding_required",
      "verified_initial_inventory_required",
      "use_shared_inventory",
    ];
    throw new RewardsError(
      known.find((e) => error.message.includes(e)) ?? "rewards_unavailable",
    );
  }
  if (result?.error) throw new RewardsError(result.error);
  return result;
}
export async function rewardSummary(user: string): Promise<RewardSummary> {
  return rewardRpc(user, "summary");
}
export async function rewardPromotion(): Promise<
  | import("./launch").LaunchPromotion
  | {
      milestone: number;
      cap: number;
      terms: string;
    }
  | null
> {
  if (!rewardsEnabled()) return null;
  unstable_noStore();
  try {
    return await rewardRpc(null, "public");
  } catch {
    return null;
  }
}
