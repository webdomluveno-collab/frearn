import {createHmac} from "node:crypto";
import {describe,expect,it} from "vitest";
import {boundedBody,makeMoneyRainWall,moneyRainConfig,parseMoneyRain} from "./transport";
const secret = "local-e2e-secret-not-used-by-provider";
const cfg = {publisher:3071,site:"freearn-live",secret};
const uid = "01234567-89ab-cdef-0123-456789abcdef";
const event = {publisher_id:3071,site:cfg.site,event:"reward.completed",status:"completed",external_uid:uid,view_id:42,ad_type:"hourly",reward_usdt:"0.00007001"};
const asBody = (o:unknown) => Buffer.from(JSON.stringify(o));
const signed = (b:Uint8Array) => "sha256="+createHmac("sha256",secret).update(b).digest("hex");
describe("MoneyRain production transport",()=>{
  it("uses only an opaque ID and verified MoneyRain origin",()=>{
    const u=makeMoneyRainWall(cfg,uid);
    expect(u.origin).toBe("https://offerwall.moneyrain.top");
    expect([...u.searchParams]).toEqual([["pub","3071"],["site","freearn-live"],["uid",uid]]);
    expect(()=>makeMoneyRainWall(cfg,"person@example.test")).toThrow();
  });
  it("fails closed if the named production site or required credentials are absent",()=>{
    expect(moneyRainConfig({})).toBeNull();
    expect(moneyRainConfig({MONEYRAIN_PUBLISHER_ID:"3071",MONEYRAIN_SITE:"freearn-qa",MONEYRAIN_POSTBACK_SECRET:secret})).toBeNull();
    expect(moneyRainConfig({MONEYRAIN_PUBLISHER_ID:"3071",MONEYRAIN_SITE:"freearn-live",MONEYRAIN_POSTBACK_SECRET:secret})).toEqual(cfg);
  });
  it("requires a valid signature over the exact raw bytes",()=>{
    const b=asBody(event);
    expect(parseMoneyRain(b,signed(b),cfg)).toEqual({status:200,event:{viewId:"42",uid,kind:"hourly",units:"7001"}});
    expect(parseMoneyRain(asBody({...event,view_id:43}),signed(b),cfg).status).toBe(403);
  });
  it("fails closed on other sites, unsupported kinds, unstable IDs and invalid amounts",()=>{
    for (const change of [{site:"freearn-qa"},{ad_type:"unknown"},{status:"reversed"},{view_id:1e20},
      {external_uid:"user@email.test"},{reward_usdt:"1e-8"},{reward_usdt:"0.000000001"},{reward_usdt:"-1"}]) {
      const b=asBody({...event,...change});
      expect(parseMoneyRain(b,signed(b),cfg).status).toBe(422);
    }
  });
  it("admits all documented ad formats",()=>{
    for(const kind of ["ptc","autosurf","youtube","leadsleap","hourly"]) {
      const b=asBody({...event,ad_type:kind});
      expect(parseMoneyRain(b,signed(b),cfg).status).toBe(200);
    }
  });
  it("limits the byte count independently from content length",async()=>{
    expect(await boundedBody(new Request("https://example.test",{method:"POST",body:"x".repeat(8193)}))).toBeNull();
    expect((await boundedBody(new Request("https://example.test",{method:"POST",body:"x".repeat(8192)})))?.length).toBe(8192);
  });
});
