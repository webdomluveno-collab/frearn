import { renderToStaticMarkup } from "react-dom/server";
import { it, expect, vi, beforeEach } from "vitest";
const mocked = vi.hoisted(() => ({
  promotion: vi.fn(),
  summary: vi.fn(),
  enabled: vi.fn(),
}));
vi.mock("./server", () => ({
  rewardPromotion: mocked.promotion,
  rewardSummary: mocked.summary,
  rewardsEnabled: mocked.enabled,
}));
import {
  RewardsMarketing,
  RewardsDashboardPreview,
} from "@/components/rewards/integrations";
beforeEach(() => {
  vi.clearAllMocks();
  mocked.enabled.mockReturnValue(true);
  mocked.promotion.mockResolvedValue({
    milestone: 1000,
    cap: 4,
    terms: "Eligibility verification may take additional time.",
  });
  mocked.summary.mockResolvedValue({ entries: [], period: null });
});
it("regular Monday promotion explains the milestone without public capacity or inventory terminology", async () => {
  const html = renderToStaticMarkup(await RewardsMarketing());
  expect(html).toContain("$10.00");
  expect(html).toContain(
    "Reach your earning milestone and unlock a mystery Steam game. Your normal earnings stay yours.",
  );
  expect(html).not.toMatch(
    /funded place|remaining slot|participant capacity|reserved|reconciliation|inventory/i,
  );
  expect(html).toContain("fulfillment may take additional time");
});
it("compact invitation makes no stock reservation or funded-place promise", async () => {
  const html = renderToStaticMarkup(
    await RewardsDashboardPreview({ userId: "synthetic" }),
  );
  expect(html).toContain("Your normal earnings stay yours.");
  expect(html).not.toMatch(/funded place|reserved|remaining slot|inventory/i);
});
it("does not advertise or fetch a disabled/unavailable reward campaign", async () => {
  mocked.promotion.mockResolvedValue(null);
  expect(await RewardsMarketing()).toBeNull();
  mocked.enabled.mockReturnValue(false);
  expect(await RewardsDashboardPreview({ userId: "synthetic" })).toBeNull();
  expect(mocked.summary).not.toHaveBeenCalled();
});
