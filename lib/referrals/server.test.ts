import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getReferralOverview, getSignupReferralCode, isReferralAttributionEnabled } from "./server";

const m = vi.hoisted(() => ({ admin: vi.fn(), session: vi.fn(), from: vi.fn(), settings: vi.fn(), select: vi.fn(), eq: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth/server", () => ({ getSupabaseAdmin: m.admin, getSessionUser: m.session }));
const token = "ab".repeat(16);
const user = { id: "fixture-user", email: "private@example.invalid" };

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("REFERRAL_PROGRAM_ENABLED","true");
  m.session.mockResolvedValue(user);
  m.settings.mockResolvedValue({data:{attribution_enabled:true},error:null});
  m.rpc.mockResolvedValue({ data:token,error:null });
  m.eq.mockResolvedValue({count:3,error:null});
  m.from.mockImplementation((table:string) => table === "referral_program_settings"
    ? {select:()=>({eq:()=>({maybeSingle:m.settings})})}
    : { select:m.select });
  m.select.mockReturnValue({ eq:m.eq });
  m.admin.mockReturnValue({ from:m.from, rpc:m.rpc });
});
afterEach(() => vi.unstubAllEnvs());

describe("trusted referral entry points", () => {
  it("fails closed with app switch off without any DB read or mutation", async () => {
    vi.stubEnv("REFERRAL_PROGRAM_ENABLED","false");
    expect(await isReferralAttributionEnabled()).toBe(false);
    expect(await getSignupReferralCode(token)).toBeNull();
    expect(await getReferralOverview()).toEqual({enabled:false});
    expect(m.admin).not.toHaveBeenCalled();
  });
  it("fails closed with absent/disabled/unreachable settings table", async () => {
    for (const result of [{data:{attribution_enabled:false},error:null},{data:null,error:null},{data:null,error:{message:"offline"}}]) {
      m.settings.mockResolvedValue(result);
      expect(await getSignupReferralCode(token)).toBeNull();
      expect(await getReferralOverview()).toEqual({enabled:false});
    }
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("only sends signup hints when both gates on and rejects malformed/duplicated params", async () => {
    expect(await getSignupReferralCode(token)).toBe(token);
    expect(await getSignupReferralCode([token,token])).toBeNull();
    expect(await getSignupReferralCode("bad; input")).toBeNull();
  });
  it("denies signed-out invite generation", async () => {
    m.session.mockResolvedValue(null);
    expect(await getReferralOverview()).toEqual({enabled:false});
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("scopes invite generation and anonymous count to the trusted session", async () => {
    const overview = await getReferralOverview();
    expect(overview.enabled).toBe(true);
    if (!overview.enabled) throw new Error("fixture");
    const link = new URL(overview.inviteLink);
    expect(link.pathname).toBe("/register");
    expect(link.searchParams.get("ref")).toBe(token);
    expect(overview.registrations).toBe(3);
    expect(JSON.stringify(overview)).not.toContain(user.email);
    expect(m.rpc).toHaveBeenCalledWith("get_or_create_referral_code",{p_user_id:user.id});
    expect(m.select).toHaveBeenCalledWith("inviter_user_id",{count:"exact",head:true});
    expect(m.eq).toHaveBeenCalledWith("inviter_user_id",user.id);
  });
  it("does not fabricate zeros if count query fails and handles gate disabled between checks", async () => {
    m.eq.mockResolvedValueOnce({count:null,error:{message:"failure"}});
    await expect(getReferralOverview()).rejects.toThrow("Referral count unavailable");
    m.rpc.mockResolvedValueOnce({data:null,error:null});
    expect(await getReferralOverview()).toEqual({enabled:false});
  });
});
