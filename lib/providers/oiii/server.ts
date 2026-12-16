import "server-only";
import { oiiiConfig, oiiiScope, oiiiTransactionId, oiiiUnits, oiiiUuid } from "./transport";

export const oiiiWallConfig = (host: string | null) =>
  process.env.OIII_WALL_ENABLED === "true" ? oiiiConfig(host ?? "", process.env) : null;

export const oiiiReviewReady = (host: string | null) =>
  Boolean(process.env.OIII_REVIEW_ENABLED === "true" && oiiiScope(host ?? "", process.env) &&
    process.env.SUPABASE_SERVICE_ROLE_KEY);

export const oiiiReleaseEnabled = (host: string | null) =>
  oiiiReviewReady(host) && process.env.OIII_MANUAL_RELEASE_ENABLED === "true";

/** Independent launch switch: the global Oiii wall remains disabled. */
export const oiiiLimitedAccessReady = (host: string | null) =>
  host === "freearn.online" && process.env.OIII_LIMITED_ACCESS_ENABLED === "true" &&
  oiiiReviewReady(host) && Boolean(oiiiConfig(host, process.env));

/** Allow only specifically reconciled, amount-pinned pilot credits in production. */
export function oiiiPilotReleaseTarget(host: string | null) {
  const values = process.env.OIII_PILOT_APPROVALS?.split(",") ?? [];
  const userId = process.env.OIII_PILOT_USER_ID ?? "";
  if (host !== "freearn.online" || !oiiiReviewReady(host) || !oiiiUuid.test(userId) ||
      !values.length || values.length > 10) return null;
  const amounts = new Map<string, string>();
  for (const value of values) {
    const [tx, usd, ...extra] = value.split("=");
    const units = usd ? oiiiUnits(usd) : null;
    if (!oiiiTransactionId.test(tx) || !units || extra.length || amounts.has(tx)) return null;
    amounts.set(tx, units);
  }
  return { amounts, userId };
}
