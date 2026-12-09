import { beforeEach, it, expect, vi } from "vitest";
const auth = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
  isAdminEmail: vi.fn(),
}));
const backend = vi.hoisted(() => ({
  rewardsEnabled: vi.fn(),
  rewardRpc: vi.fn(),
  RewardsError: class extends Error {},
}));
vi.mock("@/lib/auth/server", () => auth);
vi.mock("@/lib/rewards/server", () => backend);
vi.mock("@/lib/rewards/crypto", () => ({
  decryptKey: vi.fn(() => "AAAAA-BBBBB-CCCCC"),
  encryptKey: vi.fn(() => ({
    fingerprint: "f",
    encrypted_key: "secret ciphertext",
  })),
}));
import { GET, POST } from "@/app/api/rewards/route";
import {
  GET as adminGet,
  POST as adminPost,
} from "@/app/api/admin/rewards/route";
const request = (data: unknown, origin = "https://freearn.online") =>
  new Request("https://freearn.online/api/rewards", {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
beforeEach(() => {
  vi.clearAllMocks();
  backend.rewardsEnabled.mockReturnValue(true);
  auth.getSessionUser.mockResolvedValue({
    id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    email: "member@example.com",
  });
  auth.isAdminEmail.mockReturnValue(false);
  backend.rewardRpc.mockResolvedValue({ ok: true });
});
it("feature flag defaults deny access before session or database work", async () => {
  backend.rewardsEnabled.mockReturnValue(false);
  expect((await GET()).status).toBe(404);
  expect((await POST(request({ action: "join", terms: "x" }))).status).toBe(
    404,
  );
  expect(auth.getSessionUser).not.toHaveBeenCalled();
  expect(backend.rewardRpc).not.toHaveBeenCalled();
});
it("requires a verified session and same origin on writes", async () => {
  auth.getSessionUser.mockResolvedValue(null);
  expect((await GET()).status).toBe(401);
  auth.getSessionUser.mockResolvedValue({ id: "one" });
  expect(
    (
      await POST(
        request({ action: "join", terms: "x" }, "https://evil.example"),
      )
    ).status,
  ).toBe(403);
  expect(backend.rewardRpc).not.toHaveBeenCalled();
});
it("uses session id, accepts no client earnings and sends no-store private key responses", async () => {
  backend.rewardRpc.mockResolvedValue({ encrypted_key: "ciphertext" });
  const r = await POST(
    request({
      action: "reveal",
      id: "bbbbbbbb-cccc-dddd-eeee-ffffffffffff",
      user: "other",
      earnings: 999999,
    }),
  );
  expect(r.status).toBe(200);
  expect(await r.json()).toEqual({ key: "AAAAA-BBBBB-CCCCC" });
  expect(r.headers.get("cache-control")).toContain("no-store");
  expect(backend.rewardRpc).toHaveBeenCalledWith(
    "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    "reveal",
    { id: "bbbbbbbb-cccc-dddd-eeee-ffffffffffff" },
  );
});
it("admin inventory requires the established administrator allowlist", async () => {
  expect((await adminGet()).status).toBe(404);
  expect((await adminPost(request({ action: "admin_pause" }))).status).toBe(
    404,
  );
  expect(backend.rewardRpc).not.toHaveBeenCalled();
});
it("never returns raw backend errors or ciphertext", async () => {
  backend.rewardRpc.mockRejectedValue(
    new Error("private db credentials + ciphertext"),
  );
  const r = await POST(
    request({ action: "claim", id: "bbbbbbbb-cccc-dddd-eeee-ffffffffffff" }),
  );
  expect(await r.json()).toEqual({ error: "rewards_unavailable" });
});
it("bounds inventory collections before schema traversal, without trusting Content-Length", async () => {
  auth.isAdminEmail.mockReturnValue(true);
  const arrays = {
    action: "admin_launch_fund",
    period: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    ids: Array.from({ length: 201 }, () => null),
  };
  expect((await adminPost(request(arrays))).status).toBe(400);
  expect(
    (
      await adminPost(
        request({
          action: "admin_launch_setup",
          intro: { providers: Array(6).fill(null) },
        }),
      )
    ).status,
  ).toBe(400);
  expect(
    (
      await adminPost(
        request({
          action: "admin_import",
          keys: [],
          padding: "x".repeat(150001),
        }),
      )
    ).status,
  ).toBe(400);
  expect(backend.rewardRpc).not.toHaveBeenCalled();
});
