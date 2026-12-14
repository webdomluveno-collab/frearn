import "server-only";
import { oiiiConfig, oiiiScope, oiiiTransactionId, oiiiUuid } from "./transport";

export const oiiiWallConfig = (host: string | null) =>
  process.env.OIII_WALL_ENABLED === "true" ? oiiiConfig(host ?? "", process.env) : null;

export const oiiiReviewReady = (host: string | null) =>
  Boolean(process.env.OIII_REVIEW_ENABLED === "true" && oiiiScope(host ?? "", process.env) &&
    process.env.SUPABASE_SERVICE_ROLE_KEY);

export const oiiiReleaseEnabled = (host: string | null) =>
  oiiiReviewReady(host) && process.env.OIII_MANUAL_RELEASE_ENABLED === "true";

/** A manually reconciled pilot can release only a single explicit transaction. */
export function oiiiPilotReleaseTarget(host: string | null) {
  const tx = process.env.OIII_PILOT_RELEASE_TRANSACTION ?? "";
  const userId = process.env.OIII_PILOT_USER_ID ?? "";
  if (host !== "freearn.online" || !oiiiReviewReady(host) ||
      !oiiiTransactionId.test(tx) || !oiiiUuid.test(userId)) return null;
  return { tx, userId };
}
