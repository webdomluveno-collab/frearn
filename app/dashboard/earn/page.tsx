import { headers } from "next/headers";
import { getMoneyRainPending } from "@/lib/providers/moneyrain/server";
import { EarnProviderTabs } from "@/components/earn-provider-tabs";
import { DemoBrowser } from "@/components/demo-browser";
import { SectionHeading } from "@/components/fx/primitives";
import { isMockAllowed } from "@/lib/providers/mock";
import { getSessionUser } from "@/lib/auth/server";
import { ageEligibility } from "@/lib/auth/age-server";
import { AgeConfirmation } from "@/components/age-confirmation";
import { earnAvailability } from "@/lib/providers/earn-availability";

/**
 * Earn page. Surveys render through the authenticated CPX SurveyWall,
 * TimeWall tasks through its authenticated launcher, and TheoremReach
 * through a separately gated authenticated launcher. The admin-only
 * Offerwall.GG iframe preview replaces the empty AdGem tab in the interface.
 * Financial Offerwall.GG rewards remain disabled.
 * No fake production surveys: demo content appears in development only.
 */
export default async function EarnPage() {
  const user = await getSessionUser();
  const eligibility = await ageEligibility(user);
  if (eligibility === "confirmation_required") return <AgeConfirmation />;
  if (eligibility === "unavailable") return <div className="notice" role="alert">We could not check earning eligibility. Please refresh and try again. Your wallet remains available.</div>;
  const availability = earnAvailability(user, (await headers()).get("host"));
  const moneyRainPending = user && availability.moneyRainLive ? await getMoneyRainPending(user.id).catch(() => null) : null;
  const showDemo = isMockAllowed();

  return (
    <div className="earn-page space-y-8">
      <SectionHeading
        eyebrow="THE EARNING MARKETPLACE"
        title="Find your kind of rewarding."
        description="Surveys, games, offers and tasks. A place to find something that fits your day, with the details up front."
      />

      <div className="earn-intro" aria-label="How earning works">
        <div><span>01</span><p>Find your fit.<small>Choose a survey, offer or task.</small></p></div>
        <div><span>02</span><p>Know the details.<small>Check rewards and requirements.</small></p></div>
        <div><span>03</span><p>Make it count.<small>Rewards wait for provider confirmation.</small></p></div>
      </div>
      <EarnProviderTabs cpxLive={availability.cpxStatus === "active"} {...availability} moneyRainPending={moneyRainPending} />

      {showDemo && <DemoBrowser />}
    </div>
  );
}
