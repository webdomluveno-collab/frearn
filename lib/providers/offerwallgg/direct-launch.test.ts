import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/providers/offerwallgg/wall/route";

const mock = vi.hoisted(() => ({
  session: vi.fn(),
  live: vi.fn(),
  admin: vi.fn(),
  previewEnabled: vi.fn(),
  signed: vi.fn(),
  preview: vi.fn(),
}));
vi.mock("@/lib/auth/server", () => ({ getSessionUser: mock.session, isAdminEmail: mock.admin }));
vi.mock("@/lib/providers/offerwallgg/financial", () => ({ isOfferwallggLiveEnabled: mock.live }));
vi.mock("@/lib/providers/offerwallgg/server", () => ({
  buildOfferwallggPreviewUrl: mock.preview,
  buildOfferwallggSignedUserUrl: mock.signed,
  isOfferwallggPreviewEnabled: mock.previewEnabled,
}));

const privateWall = "https://offerwall.gg/wall/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa?userId=the-session-user&signature=fixture";
const previewWall = "https://offerwall.gg/wall/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa?signature=preview-fixture";
const url = (query = "") => new Request("https://freearn.online/api/providers/offerwallgg/wall" + query);

describe("Offerwall.GG direct launch", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mock.session.mockResolvedValue({ id: "the-session-user", email: "tester@example.test" });
    mock.signed.mockReturnValue(privateWall);
    mock.preview.mockReturnValue(previewWall);
  });

  it("uses only the authenticated member and provider destination, with no cache", async () => {
    mock.live.mockReturnValue(true);
    const response = await GET(url("?open=1&userId=other&next=https%3A%2F%2Fexample.invalid"));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(privateWall);
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(mock.signed).toHaveBeenCalledWith("the-session-user");
  });

  it("does not mint a link without a session", async () => {
    mock.live.mockReturnValue(true);
    mock.session.mockResolvedValue(null);
    const response = await GET(url("?open=1"));
    expect(response.status).toBe(401);
    expect(response.headers.get("location")).toBeNull();
    expect(mock.signed).not.toHaveBeenCalled();
  });

  it("preserves the live JSON endpoint for existing clients", async () => {
    mock.live.mockReturnValue(true);
    const response = await GET(url());
    expect(await response.json()).toEqual({ url: privateWall, previewOnly: false });
  });

  it("keeps the unsigned-user admin preview unchanged and rejects launch when live is off", async () => {
    mock.admin.mockReturnValue(true);
    mock.previewEnabled.mockReturnValue(true);
    const denied = await GET(url("?open=1"));
    expect(denied.status).toBe(503);
    expect(denied.headers.get("location")).toBeNull();
    expect(mock.signed).not.toHaveBeenCalled();
    const response = await GET(url());
    expect(await response.json()).toEqual({ url: previewWall, previewOnly: true });
  });

  it("rejects non-admin previews when live is off", async () => {
    mock.previewEnabled.mockReturnValue(true);
    const response = await GET(url());
    expect(response.status).toBe(403);
    expect(mock.preview).not.toHaveBeenCalled();
  });
});
