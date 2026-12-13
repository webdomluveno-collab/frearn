import "server-only";
import { oiiiConfig, oiiiScope } from "./transport";

export const oiiiWallConfig = (host: string | null) =>
  process.env.OIII_WALL_ENABLED === "true" ? oiiiConfig(host ?? "", process.env) : null;

export const oiiiReviewReady = (host: string | null) =>
  Boolean(process.env.OIII_REVIEW_ENABLED === "true" && oiiiScope(host ?? "", process.env) &&
    process.env.SUPABASE_SERVICE_ROLE_KEY);

export const oiiiReleaseEnabled = (host: string | null) =>
  oiiiReviewReady(host) && process.env.OIII_MANUAL_RELEASE_ENABLED === "true";
