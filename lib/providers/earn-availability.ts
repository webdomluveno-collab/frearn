import "server-only";
import { getSurveyWall } from "@/lib/providers";
import { cpxTrafficStatus } from "./cpx-availability";
import { type SessionUser, isAdminEmail } from "@/lib/auth/server";
import { oiiiLimitedAccessReady, oiiiReviewReady, oiiiWallConfig } from "@/lib/providers/oiii/server";
import { moneyRainWallConfig } from "@/lib/providers/moneyrain/server";
import { isOfferwallggPreviewEnabled } from "@/lib/providers/offerwallgg/server";
import { isOfferwallggLiveEnabled } from "@/lib/providers/offerwallgg/financial";
import { isTheoremreachWallEnabledForUser } from "@/lib/providers/theoremreach/server";

/** Only provider launch configuration/consent flags; never promises a user's
 * actual available opportunities. Server-side so no provider secrets are exposed. */
export function earnAvailability(user: SessionUser | null, host: string | null) {
  const cpxStatus = cpxTrafficStatus(getSurveyWall("cpx")?.isConfigured() ?? false);
  const timewallLive = Boolean(getSurveyWall("timewall")?.isConfigured());
  const theoremreachLive = isTheoremreachWallEnabledForUser(user?.id ?? null);
  const offerwallggLive = isOfferwallggLiveEnabled();
  const offerwallggPreview = !offerwallggLive && isAdminEmail(user?.email) && isOfferwallggPreviewEnabled();
  const moneyRainLive = Boolean(user && process.env.MONEYRAIN_WALL_ENABLED === "true" && moneyRainWallConfig(host));
  const oiii = user && process.env.OIII_WALL_ENABLED === "true" ? oiiiWallConfig(host) : null;
  const oiiiLive = Boolean(user && oiii && (oiii.scope === "live" || isAdminEmail(user.email)));
  const oiiiLimited = Boolean(user && oiiiLimitedAccessReady(host));
  const oiiiPilot = Boolean(user && process.env.OIII_PILOT_READY === "true" &&
    user.id === process.env.OIII_PILOT_USER_ID && host === "freearn.online" && oiiiReviewReady("freearn.online"));
  return { cpxStatus, timewallLive, theoremreachLive, offerwallggLive, offerwallggPreview, moneyRainLive, oiiiLive, oiiiLimited, oiiiPilot };
}
export type EarnAvailability = ReturnType<typeof earnAvailability>;
