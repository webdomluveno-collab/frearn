import { it, expect, vi, beforeEach } from "vitest";
const m = vi.hoisted(() => ({
  user: vi.fn(),
  enabled: vi.fn(),
  summary: vi.fn(),
  redirect: vi.fn(() => {
    throw Error("redirect-login");
  }),
}));
vi.mock("@/lib/auth/server", () => ({ getSessionUser: m.user }));
vi.mock("./server", () => ({
  rewardsEnabled: m.enabled,
  rewardSummary: m.summary,
}));
vi.mock("next/navigation", () => ({
  redirect: m.redirect,
  useRouter: () => ({ refresh: () => {} }),
}));
vi.mock("@/components/rewards/integrations", () => ({
  RewardsMarketing: () => null,
}));
import RewardsPage from "@/app/dashboard/rewards/page";
import { RewardsMarketing } from "@/components/rewards/integrations";
beforeEach(() => {
  vi.clearAllMocks();
  m.enabled.mockReturnValue(false);
  m.user.mockResolvedValue({ id: "verified-user" });
});
it("keeps the announcement readable to signed-in members without enabling reward data or writes", async () => {
  const page = await RewardsPage();
  expect(page.type).toBe(RewardsMarketing);
  expect(m.summary).not.toHaveBeenCalled();
  expect(m.user).toHaveBeenCalledOnce();
});
it("still requires authentication for the Rewards route while participation is disabled", async () => {
  m.user.mockResolvedValue(null);
  await expect(RewardsPage()).rejects.toThrow("redirect-login");
  expect(m.redirect).toHaveBeenCalledWith("/login");
  expect(m.summary).not.toHaveBeenCalled();
});
