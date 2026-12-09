import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth/server";
import { rewardsEnabled, rewardSummary } from "@/lib/rewards/server";
import { RewardsView } from "@/components/rewards/rewards-view";
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Weekly Rewards | Freearn",
  robots: { index: false, follow: false },
};
export default async function RewardsPage() {
  if (!rewardsEnabled()) notFound();
  const user = await getSessionUser();
  if (!user) redirect("/login");
  try {
    return <RewardsView initial={await rewardSummary(user.id)} />;
  } catch {
    return (
      <section>
        <h1>Your rewards are safe.</h1>
        <p>
          Rewards are temporarily unavailable. Please try again later. Your
          balance and previously assigned games are unaffected.
        </p>
      </section>
    );
  }
}
