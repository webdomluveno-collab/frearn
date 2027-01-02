import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/server";
import { getReferralOverview, type ReferralOverview } from "@/lib/referrals/server";
import { ReferralsView } from "@/components/referrals-view";

export default async function ReferralsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  let overview: ReferralOverview = { enabled: false };
  let unavailable = false;
  try {
    overview = await getReferralOverview();
  } catch {
    // No false zeros or fabricated earning/progress when a read fails.
    unavailable = true;
  }
  return <ReferralsView overview={overview} unavailable={unavailable} />;
}
