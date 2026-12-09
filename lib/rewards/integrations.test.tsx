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
it("announces the scheduled launch even with participation disabled, without exposing internal controls", async () => {
  const html = renderToStaticMarkup(await RewardsMarketing());
  expect(html).toContain("Starts Friday");
  expect(html).toContain("Freearn Weekly Rewards begins this Friday.");
  expect(html).toContain("Participation is not open yet");
  expect(html).toContain(
    "Starting Monday, unlock a mystery Steam game for every $10 in eligible weekly earnings.",
  );
  expect(html).toContain('href="/dashboard/rewards"');
  expect(html).toContain('href="https://t.me/freearonline"');
  expect(html).toContain('target="_blank"');
  expect(html).not.toMatch(
    /funded place|remaining slot|participant capacity|reserved|reconciliation|inventory|liability/i,
  );
});
it("shows a compact dashboard invitation independently of activation", async () => {
  const html = renderToStaticMarkup(await RewardsDashboardPreview());
  expect(html).toContain("Starts Friday");
  expect(html).toContain("Explore Rewards");
  expect(html).toContain(
    "Keep all your normal earnings. Games are extra rewards.",
  );
});
it("announces $10 after Monday with a truthful unavailable state rather than a stale $5 promise", async () => {
  vi.setSystemTime(new Date("2026-12-13T23:00Z"));
  const html = renderToStaticMarkup(await RewardsMarketing());
  expect(html).toContain("$10.");
  expect(html).not.toContain("$5");
  expect(html).not.toContain("Starts Friday");
  expect(html).toContain("Participation is currently unavailable");
  expect(html).toContain("New participation is not open right now.");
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
  expect(html).not.toContain("Participation is currently unavailable");
});
