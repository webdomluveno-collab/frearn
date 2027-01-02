/** Provider traffic and technical configuration are distinct facts.
 * Default conservatively to the known paused state after the Dec 2026 review.
 * Only set CPX_TRAFFIC_STATUS=active after CPX confirms traffic was restored.
 * This governs display and default selection, not the signed webhook or auth gates. */
export type CpxTrafficStatus = "active" | "paused" | "unconfigured";
export function cpxTrafficStatus(configured: boolean, status = process.env.CPX_TRAFFIC_STATUS): CpxTrafficStatus {
  if (!configured) return "unconfigured";
  return status === "active" ? "active" : "paused";
}
