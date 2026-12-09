// Synchronous adapter for legacy renderToStaticMarkup screen tests. It renders
// the actual banner with a disconnected announcement; async server behavior is
// covered separately by lib/rewards/integrations.test.tsx.
import { LaunchBanner } from "@/components/rewards/launch-banner";
import { buildAnnouncement } from "@/lib/rewards/announcement";
const campaign = () => buildAnnouncement(null, new Date("2026-12-09T12:00Z"));
export function RewardsMarketing() {
  return <LaunchBanner campaign={campaign()} />;
}
export function RewardsDashboardPreview() {
  return <LaunchBanner campaign={campaign()} compact />;
}
