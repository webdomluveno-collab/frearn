import { notFound } from "next/navigation";
import { getSessionUser, isAdminEmail } from "@/lib/auth/server";
import { rewardRpc } from "@/lib/rewards/server";
import { RewardsAdmin } from "@/components/rewards/admin-view";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Rewards Management | Freearn",
  robots: { index: false, follow: false },
};
export default async function RewardsAdminPage() {
  const user = await getSessionUser();
  if (!user || !isAdminEmail(user.email)) notFound();
  try {
    return (
      <RewardsAdmin
        initial={await rewardRpc(user.id, "admin_overview", {}, true)}
      />
    );
  } catch {
    return (
      <main>
        <h1>Rewards Management</h1>
        <p>
          Reward storage is unavailable. Apply the reviewed additive migration
          in staging first. The program remains disabled.
        </p>
      </main>
    );
  }
}
