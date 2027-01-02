import { renderToStaticMarkup } from "react-dom/server";
import { it, expect, vi, beforeEach, afterEach } from "vitest";
const mocked = vi.hoisted(() => ({ promotion: vi.fn() }));
vi.mock("./server", () => ({ rewardPromotion: mocked.promotion }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {} }),
}));
import {
  RewardsMarketing,
  RewardsDashboardPreview,
} from "@/components/rewards/integrations";
beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-09T12:00Z"));
  mocked.promotion.mockResolvedValue(null);
});
afterEach(() => vi.useRealTimers());
it("does not promise a scheduled launch with participation disabled, without exposing internal controls", async () => {
  const html = renderToStaticMarkup(await RewardsMarketing());
  expect(html).toContain("Participation is currently closed");
  expect(html).toContain("We’ll announce when the next challenge opens.");
  expect(html).not.toContain("Starts Friday");
  expect(html).not.toMatch(/Earn.*\$5|Unlock a Steam game/);
  expect(html).toContain('href="/dashboard/rewards"');
  expect(html).toContain('href="https://t.me/freearonline"');
  expect(html).toContain('target="_blank"');
  expect(html).not.toMatch(
    /funded place|remaining slot|participant capacity|reserved|reconciliation|inventory|liability/i,
  );
});
it("shows a compact closed dashboard notice independently of activation", async () => {
  const html = renderToStaticMarkup(await RewardsDashboardPreview());
  expect(html).toContain("Participation is currently closed");
  expect(html).toContain("View Rewards");
  expect(html).toContain("Your regular earnings");
  expect(html).not.toContain("Unlock a Steam game");
});
it("stays closed after Monday instead of promising either milestone", async () => {
  vi.setSystemTime(new Date("2026-12-13T23:00Z"));
  const html = renderToStaticMarkup(await RewardsMarketing());
  expect(html).not.toContain("$10.");
  expect(html).not.toContain("$5");
  expect(html).not.toContain("Starts Friday");
  expect(html).toContain("Participation is currently closed");
  expect(html).toContain("We’ll announce when the next challenge opens.");
});
it("shows the current weekly message when verified public promotion is available", async () => {
  vi.setSystemTime(new Date("2026-12-14T12:00Z"));
  mocked.promotion.mockResolvedValue({
    milestone: 1000,
    cap: 4,
    terms: "Eligibility is verified.",
  });
  const html = renderToStaticMarkup(await RewardsMarketing());
  expect(html).toContain("Weekly Rewards · This week");
  expect(html).not.toContain("Participation is currently closed");
});
