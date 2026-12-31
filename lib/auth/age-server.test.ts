import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ admin: vi.fn(), from: vi.fn(), select: vi.fn(), eq: vi.fn(), maybeSingle: vi.fn(), upsert: vi.fn(), session: vi.fn() }));
vi.mock("@/lib/auth/server", () => ({ getSupabaseAdmin: m.admin, getSessionUser: m.session }));
import { ageEligibility, providerAgeDenial, recordAgeConfirmation } from "./age-server";
import { POST } from "@/app/api/account/age-confirmation/route";
const user = { id:"member", email:"member@example.invalid" };
beforeEach(() => {
  vi.clearAllMocks(); vi.stubEnv("AGE_CONFIRMATION_REQUIRED","true");
  m.admin.mockReturnValue({ from:m.from });
  m.from.mockReturnValue({ select:m.select, upsert:m.upsert });
  m.select.mockReturnValue({ eq:m.eq }); m.eq.mockReturnValue({eq:m.eq,maybeSingle:m.maybeSingle});
  m.maybeSingle.mockResolvedValue({data:null,error:null}); m.upsert.mockResolvedValue({error:null});
  m.session.mockResolvedValue(user);
});
afterEach(() => vi.unstubAllEnvs());
function request(body: unknown, origin = "https://freearn.online") {
  return new Request("https://freearn.online/api/account/age-confirmation", {
    method:"POST", headers:{origin,"content-type":"application/json"}, body:JSON.stringify(body)
  });
}
describe("age eligibility", () => {
  it("no server flag means no database dependency",async()=>{vi.stubEnv("AGE_CONFIRMATION_REQUIRED","false");expect(await ageEligibility(user)).toBe("allowed");expect(m.admin).not.toHaveBeenCalled();});
  it("does not grant access without stored declaration",async()=>{expect(await ageEligibility(user)).toBe("confirmation_required");expect((await providerAgeDenial(user))?.status).toBe(403);});
  it("fails closed on database error",async()=>{m.maybeSingle.mockResolvedValue({error:{message:"offline"}});expect((await providerAgeDenial(user))?.status).toBe(503);});
  it("only grants access to the matching version and account",async()=>{m.maybeSingle.mockResolvedValue({data:{user_id:user.id},error:null});expect(await providerAgeDenial(user)).toBeNull();expect(m.eq).toHaveBeenCalledWith("user_id",user.id);expect(m.eq).toHaveBeenCalledWith("policy_version","18-plus-v1");});
  it("confirmation is account-scoped and idempotent",async()=>{expect(await recordAgeConfirmation(user)).toBe(true);expect(m.upsert).toHaveBeenCalledWith({user_id:user.id,policy_version:"18-plus-v1",source:"earn_confirmation"},{onConflict:"user_id,policy_version",ignoreDuplicates:true});});
});
describe("confirmation endpoint",()=>{
  it("denies cross-origin and missing affirmation",async()=>{expect((await POST(request({confirmed:true},"https://other.invalid"))).status).toBe(403);expect((await POST(request({confirmed:"true"}))).status).toBe(400);expect(m.upsert).not.toHaveBeenCalled();});
  it("denies signed-out request",async()=>{m.session.mockResolvedValue(null);expect((await POST(request({confirmed:true}))).status).toBe(401);expect(m.upsert).not.toHaveBeenCalled();});
  it("ignores forged identity in body",async()=>{expect((await POST(request({confirmed:true,user_id:"another"}))).status).toBe(200);expect(m.upsert.mock.calls[0][0].user_id).toBe(user.id);});
});
