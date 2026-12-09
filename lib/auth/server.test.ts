import { beforeEach, afterEach, it, expect, vi } from "vitest";
const m = vi.hoisted(() => ({
  cookies: vi.fn(),
  create: vi.fn(),
  getUser: vi.fn(),
  getAll: vi.fn(),
  set: vi.fn(),
}));
vi.mock("next/headers", () => ({ cookies: m.cookies }));
vi.mock("@supabase/ssr", () => ({ createServerClient: m.create }));
import { getSessionUser, getSupabaseServer } from "./server";
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://fixture.supabase.invalid");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fixture-public");
  m.cookies.mockResolvedValue({ getAll: m.getAll, set: m.set });
  m.create.mockReturnValue({ auth: { getUser: m.getUser } });
});
afterEach(() => vi.unstubAllEnvs());
it("awaits the Next 15 cookie store and retains SDK refresh cookie attributes", async () => {
  await getSupabaseServer();
  const options = m.create.mock.calls[0][2];
  m.getAll.mockReturnValue([{ name: "session", value: "synthetic" }]);
  expect(options.cookies.getAll()).toEqual([
    { name: "session", value: "synthetic" },
  ]);
  const cookie = {
    name: "session",
    value: "new-synthetic",
    options: { httpOnly: true, secure: true, sameSite: "lax", path: "/" },
  };
  options.cookies.setAll([cookie]);
  expect(m.set).toHaveBeenCalledWith(cookie.name, cookie.value, cookie.options);
});
it("uses verified getUser rather than cookie or metadata claims for identity", async () => {
  m.getUser.mockResolvedValue({
    data: { user: { id: "verified", email: "verified@example.invalid" } },
    error: null,
  });
  expect(await getSessionUser()).toEqual({
    id: "verified",
    email: "verified@example.invalid",
  });
  m.getUser.mockResolvedValue({
    data: { user: null },
    error: { message: "invalid" },
  });
  expect(await getSessionUser()).toBeNull();
});
it("keeps render-only cookie writes safe while middleware owns session refresh", async () => {
  m.set.mockImplementation(() => {
    throw Error("read-only component");
  });
  await getSupabaseServer();
  expect(() =>
    m.create.mock.calls[0][2].cookies.setAll([
      { name: "x", value: "y", options: {} },
    ]),
  ).not.toThrow();
});
