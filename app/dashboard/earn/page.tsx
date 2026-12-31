import { oiiiLimitedAccessReady, oiiiReviewReady, oiiiWallConfig } from "@/lib/providers/oiii/server";
import { headers } from "next/headers";
import { getMoneyRainPending, moneyRainWallConfig } from "@/lib/providers/moneyrain/server";
import { EarnProviderTabs } from "@/components/earn-provider-tabs";
import { DemoBrowser } from "@/components/demo-browser";
import { SectionHeading } from "@/components/fx/primitives";
import { getSurveyWall } from "@/lib/providers";
import { isMockAllowed } from "@/lib/providers/mock";
import { getSessionUser, isAdminEmail } from "@/lib/auth/server";
import { ageEligibility } from "@/lib/auth/age-server";
import { AgeConfirmation } from "@/components/age-confirmation";
import { isOfferwallggPreviewEnabled } from "@/lib/providers/offerwallgg/server";
import { isOfferwallggLiveEnabled } from "@/lib/providers/offerwallgg/financial";
import { isTheoremreachWallEnabledForUser } from "@/lib/providers/theoremreach/server";

/**
 * Earn page. Surveys render through the authenticated CPX SurveyWall,
 * TimeWall tasks through its authenticated launcher, and TheoremReach
 * through a separately gated authenticated launcher. The admin-only
 * Offerwall.GG iframe preview replaces the empty AdGem tab in the interface.
 * Financial Offerwall.GG rewards remain disabled.
 * No fake production surveys: demo content appears in development only.
 */
export default async function EarnPage() {
  const cpxLive = getSurveyWall("cpx")?.isConfigured() ?? false;
  const user = await getSessionUser();
  const eligibility = await ageEligibility(user);
  if (eligibility === "confirmation_required") return <AgeConfirmation />;
  if (eligibility === "unavailable") return <div className="notice" role="alert">We could not check earning eligibility. Please refresh and try again. Your wallet remains available.</div>;
  const theoremreachLive = isTheoremreachWallEnabledForUser(user?.id ?? null);
  const offerwallggLive = isOfferwallggLiveEnabled();
  const offerwallggPreview = !offerwallggLive && isAdminEmail(user?.email) && isOfferwallggPreviewEnabled();
  const moneyRainLive = Boolean(user && process.env.MONEYRAIN_WALL_ENABLED === "true" && moneyRainWallConfig((await headers()).get("host")));
  const moneyRainPending = user && moneyRainLive ? await getMoneyRainPending(user.id).catch(() => null) : null;
  const oiii = user && process.env.OIII_WALL_ENABLED === "true" ? oiiiWallConfig((await headers()).get("host")) : null;
  const oiiiLive = Boolean(user && oiii && (oiii.scope === "live" || isAdminEmail(user.email)));
  const oiiiLimited = Boolean(user && oiiiLimitedAccessReady((await headers()).get("host")));
  const oiiiPilot = Boolean(user && process.env.OIII_PILOT_READY === "true" &&
    user.id === process.env.OIII_PILOT_USER_ID && (await headers()).get("host") === "freearn.online" &&
    oiiiReviewReady("freearn.online"));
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
      <EarnProviderTabs cpxLive={cpxLive} theoremreachLive={theoremreachLive} offerwallggPreview={offerwallggPreview} offerwallggLive={offerwallggLive} moneyRainLive={moneyRainLive} moneyRainPending={moneyRainPending} oiiiLive={oiiiLive} oiiiPilot={oiiiPilot} oiiiLimited={oiiiLimited} />

      {showDemo && <DemoBrowser />}
    </div>
  );
}
