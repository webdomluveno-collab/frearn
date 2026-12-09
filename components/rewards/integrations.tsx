import { LaunchBanner } from "./launch-banner";
import Link from "next/link";
import {
  rewardPromotion,
  rewardsEnabled,
  rewardSummary,
} from "@/lib/rewards/server";
import { dollars } from "@/lib/rewards/model";
import { Gift } from "./gift";
import styles from "./rewards.module.css";
export async function RewardsMarketing() {
  const campaign = await rewardPromotion();
  if (!campaign) return null;
  if ("phase" in campaign) return <LaunchBanner campaign={campaign} />;
  return (
    <section className={styles.promo} aria-labelledby="weekly-promo-title">
      <div>
        <span className={styles.kicker}>FREEARN WEEKLY REWARDS</span>
        <h2 id="weekly-promo-title">Earn money. Unlock games.</h2>
        <p>
          Reach your earning milestone and unlock a mystery Steam game. Your
          normal earnings stay yours.
        </p>
        <p>
          Every {dollars(campaign.milestone)} in eligible weekly earnings brings
          another mystery game, up to {campaign.cap} per member. Rewards are
          subject to eligibility verification; fulfillment may take additional
          time when compatible games need replenishing.
        </p>
        <Link className={styles.cta} href="/dashboard/rewards">
          Discover Weekly Rewards ↗
        </Link>
        <details>
          <summary>Campaign terms</summary>
          <p>{campaign.terms}</p>
        </details>
      </div>
      <Gift />
    </section>
  );
}
export async function RewardsDashboardPreview({ userId }: { userId: string }) {
  if (!rewardsEnabled()) return null;
  try {
    const data = await rewardSummary(userId),
      entry = data.entries.find((e) => e.period_id === data.period?.id);
    const promotion = await rewardPromotion();
    if (promotion && "phase" in promotion)
      return <LaunchBanner campaign={promotion} compact />;
    if (!entry && !promotion) return null;
    return (
      <section className={`${styles.root} ${styles.compact}`}>
        <Gift small />
        <div>
          <span className={styles.kicker}>YOUR WEEK, WITH A LITTLE EXTRA</span>
          <strong>
            {entry
              ? `${dollars(entry.confirmed_cents)} in verified weekly earnings`
              : "Earn money. Unlock games."}
          </strong>
          <p>
            {entry
              ? `${entry.entitlements.length} gifts unlocked. Your cash stays yours.`
              : "Reach your earning milestone and unlock a mystery Steam game. Your normal earnings stay yours."}
          </p>
          {entry && (
            <progress
              value={Math.min(
                entry.confirmed_cents,
                entry.settings.user_cap * entry.settings.milestone_cents,
              )}
              max={entry.settings.user_cap * entry.settings.milestone_cents}
              aria-label="Weekly rewards progress"
            />
          )}
        </div>
        <Link href="/dashboard/rewards">Your rewards ↗</Link>
      </section>
    );
  } catch {
    return null;
  }
}
