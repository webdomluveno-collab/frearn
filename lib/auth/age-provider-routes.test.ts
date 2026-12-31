import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ user: vi.fn(), gate: vi.fn(), eligibility:vi.fn(), admin:vi.fn() }));
vi.mock("@/lib/auth/server", () => ({ getSessionUser:m.user, getSupabaseAdmin:m.admin, isAdminEmail:()=>false }));
vi.mock("@/lib/auth/age-server", () => ({ providerAgeDenial:m.gate,ageEligibility:m.eligibility }));
import { GET as cpx } from "@/app/api/providers/cpx/wall/route";
import { GET as adgem } from "@/app/api/providers/adgem/wall/route";
import { GET as timewall } from "@/app/api/providers/timewall/wall/route";
import { GET as offerwallgg } from "@/app/api/providers/offerwallgg/wall/route";
import { GET as theoremreach } from "@/app/api/providers/theoremreach/wall/route";
import { GET as moneyrain } from "@/app/api/providers/moneyrain/wall/route";
import { GET as oiii } from "@/app/api/providers/oiii/wall/route";
import { GET as pilotGet, POST as pilotPost } from "@/app/api/providers/oiii/pilot/route";
vi.mock("@/lib/providers/oiii/server",async(importOriginal)=>{
 const original = await importOriginal<typeof import("@/lib/providers/oiii/server")>();
 return {...original,oiiiLimitedAccessReady:()=>true};
});
vi.mock("@/lib/providers/oiii/transport",async(importOriginal)=>{
 const original = await importOriginal<typeof import("@/lib/providers/oiii/transport")>();
 return {...original,oiiiConfig:()=>({scope:"live",apiKey:"fixture"}),oiiiUuid:{test:()=>false}};
});
beforeEach(() => {
 vi.clearAllMocks();m.user.mockResolvedValue({id:"member",email:"member@example.invalid"});
 m.gate.mockImplementation(()=>Response.json({error:"age_confirmation_required"},{status:403}));
 m.eligibility.mockResolvedValue("confirmation_required");
});
describe("provider launch routes cannot bypass self-declared age gate",()=>{
  it.each([
    ["CPX",()=>cpx()],["AdGem",()=>adgem()],["TimeWall",()=>timewall()],
    ["Offerwall.GG",()=>offerwallgg(new Request("https://freearn.online/api/providers/offerwallgg/wall?open=1"))],
    ["TheoremReach",()=>theoremreach()],
    ["MoneyRain",()=>moneyrain(new Request("https://freearn.online/api/providers/moneyrain/wall"))],
    ["Oiii",()=>oiii(new Request("https://freearn.online/api/providers/oiii/wall"))]
  ] as const)("%s denies before issuing a URL",async(_,run)=>{
    expect((await run()).status).toBe(403);
    expect(m.gate).toHaveBeenCalledWith({id:"member",email:"member@example.invalid"});
    expect(m.admin).not.toHaveBeenCalled();
  });
  it("Oiii consent GET and POST also gate age without enrolling",async()=>{
    vi.stubEnv("OIII_REVIEW_ENABLED","true");
    try {
      expect((await pilotGet(new Request("https://freearn.online/api/providers/oiii/pilot"))).status).toBe(404);
      expect((await pilotPost(new Request("https://freearn.online/api/providers/oiii/pilot",{method:"POST",headers:{origin:"https://freearn.online"}}))).status).toBe(404);
      expect(m.eligibility).toHaveBeenCalledTimes(2); expect(m.admin).not.toHaveBeenCalled();
    } finally {vi.unstubAllEnvs();}
  });
});
