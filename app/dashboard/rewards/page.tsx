import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth/server";
import { rewardsEnabled, rewardSummary } from "@/lib/rewards/server";
import { RewardsMarketing } from "@/components/rewards/integrations";
import { RewardsView } from "@/components/rewards/rewards-view";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Weekly Rewards | Freearn",
  robots: { index: false, follow: false },
};
export default async function RewardsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!rewardsEnabled()) return <RewardsMarketing heading="h1" />;
  try {
    const data = await rewardSummary(user.id);
    return (
      <>
        {!data.launch && <RewardsMarketing compact />}
        <RewardsView initial={data} />
      </>
    );
  } catch {
    return (
      <>
        <RewardsMarketing compact />
        <section>
          <h1>Your rewards are safe.</h1>
          <p>
            Rewards are temporarily unavailable. Please try again later. Your
            balance and previously assigned games are unaffected.
          </p>
        </section>
      </>
    );
  }
}
