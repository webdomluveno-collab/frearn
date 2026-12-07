import {createHmac} from "node:crypto";
import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import { GET } from "@/app/api/providers/moneyrain/wall/route";
import { POST } from "@/app/api/providers/moneyrain/postback/route";
import { getSessionUser,getSupabaseAdmin } from "@/lib/auth/server";

vi.mock("@/lib/auth/server",()=>({
  getSessionUser:vi.fn(), getSupabaseAdmin:vi.fn(), isSupabaseConfigured:()=>true,
}));
const authUser="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const opaque="bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const key="only-a-synthetic-key-for-route-checks";
const wallPath="/api/providers/moneyrain/wall";
const event={event:"reward.completed",status:"completed",publisher_id:3071,site:"freearn-live",view_id:1234,external_uid:opaque,ad_type:"ptc",reward_usdt:"0.00007001"};
const rpc=vi.fn();

function webhook(overrides:Record<string,unknown>={}, host="freearn.online") {
  const body=JSON.stringify({...event,...overrides});
  const h="sha256="+createHmac("sha256",key).update(body).digest("hex");
  return new Request("https://"+host+"/api/providers/moneyrain/postback",{method:"POST",body,headers:{"x-moneyrain-signature":h}});
}
beforeEach(()=>{
  vi.clearAllMocks();rpc.mockReset();
  vi.mocked(getSessionUser).mockResolvedValue({id:authUser,email:"mock@example.test"});
  vi.mocked(getSupabaseAdmin).mockReturnValue({rpc} as unknown as ReturnType<typeof getSupabaseAdmin>);
  for(const [k,v] of Object.entries({
    NEXT_PUBLIC_SUPABASE_URL:"https://trdawtkflhcuyfrdgywy.supabase.co",SUPABASE_SERVICE_ROLE_KEY:"test-only",
    MONEYRAIN_PUBLISHER_ID:"3071",MONEYRAIN_SITE:"freearn-live",MONEYRAIN_POSTBACK_SECRET:key,
    MONEYRAIN_WALL_ENABLED:"true",MONEYRAIN_POSTBACK_ENABLED:"true",
  })) vi.stubEnv(k,v);
});
afterEach(()=>vi.unstubAllEnvs());

describe("MoneyRain integration routes",()=>{
  it("uses the current signed-in account internally and sends only the opaque ID to MoneyRain",async()=>{
    rpc.mockResolvedValue({data:opaque,error:null});
    const response=await GET(new Request("https://freearn.online"+wallPath+"?uid=someone-else"));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("https://offerwall.moneyrain.top/wall.php?pub=3071&site=freearn-live&uid="+opaque);
    expect(rpc).toHaveBeenCalledWith("ensure_moneyrain_identity",{p_user_id:authUser});
  });
  it("rejects everyone on the wrong host or mismatched database and rejects signed-out launches",async()=>{
    expect((await GET(new Request("https://deploy-preview-16--freearnofficial.netlify.app"+wallPath))).status).toBe(404);
    vi.mocked(getSessionUser).mockResolvedValueOnce(null);
    expect((await GET(new Request("https://freearn.online"+wallPath))).status).toBe(401);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL","https://zcjucalejuuxgugwzcuw.supabase.co");
    expect((await POST(webhook())).status).toBe(503);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("enqueues an authenticated event and acknowledges exact retries only",async()=>{
    rpc.mockResolvedValueOnce({data:"pending",error:null}).mockResolvedValueOnce({data:"duplicate",error:null})
      .mockResolvedValueOnce({data:"conflict",error:null});
    expect((await POST(webhook())).status).toBe(200);
    expect((await POST(webhook())).status).toBe(200);
    expect((await POST(webhook())).status).toBe(409);
    expect(rpc).toHaveBeenCalledWith("record_moneyrain_reward",
      {p_view_id:"1234",p_external_uid:opaque,p_ad_type:"ptc",p_gross_units:"7001"});
    expect(rpc.mock.calls.every(([name])=>name==="record_moneyrain_reward")).toBe(true);
  });
  it("does not issue earning links or acknowledge a callback with disabled intake",async()=>{
    vi.stubEnv("MONEYRAIN_POSTBACK_ENABLED","false");
    expect((await GET(new Request("https://freearn.online"+wallPath))).status).toBe(404);
    expect((await POST(webhook())).status).toBe(503);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("can only use staging placement + QA DB on precisely the configured preview host",async()=>{
    const host="deploy-preview-17--freearnofficial.netlify.app";
    vi.stubEnv("MONEYRAIN_SITE","freearn-stage");
    vi.stubEnv("MONEYRAIN_STAGE_HOST",host);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL","https://zcjucalejuuxgugwzcuw.supabase.co");
    rpc.mockResolvedValue({data:"pending",error:null});
    expect((await POST(webhook({site:"freearn-stage"},host))).status).toBe(200);
    expect((await POST(webhook({site:"freearn-stage"}))).status).toBe(503);
    expect((await POST(webhook({site:"freearn-stage"},"deploy-preview-18--freearnofficial.netlify.app"))).status).toBe(503);
  });
});
