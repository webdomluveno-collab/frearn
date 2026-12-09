import { LaunchBanner } from "./launch-banner";
import { rewardPromotion } from "@/lib/rewards/server";
import { buildAnnouncement } from "@/lib/rewards/announcement";
/** Public announcement only. All participation/claim gates remain in their existing APIs. */
export async function RewardsMarketing({
  compact = false,
  heading = "h2",
}: { compact?: boolean; heading?: "h1" | "h2" } = {}) {
  const announcement = buildAnnouncement(await rewardPromotion());
  return (
    <LaunchBanner campaign={announcement} compact={compact} heading={heading} />
  );
}
export async function RewardsDashboardPreview() {
  return RewardsMarketing({ compact: true });
}
