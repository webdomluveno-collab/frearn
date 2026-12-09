import {
  INTRO_TERMS,
  LAUNCH_END,
  LAUNCH_START,
  type LaunchPromotion,
} from "./launch";
export type CampaignPhase = "upcoming" | "active" | "weekly";
export type RewardAnnouncement = Omit<LaunchPromotion, "phase"> & {
  phase: CampaignPhase;
  available: boolean;
};
export function announcementPhase(time: number): CampaignPhase {
  return time < Date.parse(LAUNCH_START)
    ? "upcoming"
    : time < Date.parse(LAUNCH_END)
      ? "active"
      : "weekly";
}
/** Presentation only: an announcement never enables enrollment, accrual or claims. */
export function buildAnnouncement(
  promotion:
    LaunchPromotion | { milestone: number; cap: number; terms: string } | null,
  time = new Date(),
): RewardAnnouncement {
  const phase = announcementPhase(time.getTime());
  const available =
    !!promotion &&
    (phase === "weekly"
      ? !("phase" in promotion) && promotion.milestone === 1000
      : "phase" in promotion &&
        promotion.milestone === 500 &&
        Date.parse(promotion.start) === Date.parse(LAUNCH_START) &&
        Date.parse(promotion.end) === Date.parse(LAUNCH_END));
  const regularTerms =
    "Regular Weekly Rewards begin Monday, December 14, 2026 at 00:00 Europe/Prague. A mystery Steam game is an extra reward for each $10 milestone in eligible weekly earnings, under the current challenge terms. Keep all your normal earnings. Join and accept the current challenge terms before participating. Rewards require eligibility verification; fulfillment may take additional time when compatible games need replenishing. Earned rewards do not expire.";
  return {
    name: "Freearn Weekly Rewards",
    start: LAUNCH_START,
    end: LAUNCH_END,
    serverTime: time.toISOString(),
    phase,
    available,
    milestone: phase === "weekly" ? 1000 : 500,
    cap: phase === "weekly" ? (promotion?.cap ?? 4) : 1,
    terms: promotion && "phase" in promotion ? promotion.terms : INTRO_TERMS,
    regularTerms:
      promotion && "phase" in promotion
        ? promotion.regularTerms
        : (promotion?.terms ?? regularTerms),
  };
}
