import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { receiveMoneyRainQa } from "./intake";
const key = "test-fixture-not-a-production-signing-key";
const event = {
  publisher_id: 3071, site: "freearn-qa", event:"reward.completed", status:"completed",
  ad_type:"hourly", view_id:1234, external_uid:"qa-alfa", reward_usdt:"0.00007001",
};
const buf = (p:unknown) => Buffer.from(JSON.stringify(p));
const signature = (raw:Uint8Array) => "sha256="+createHmac("sha256",key).update(raw).digest("hex");
function setup() {
  const record=vi.fn<NonNullable<Parameters<typeof receiveMoneyRainQa>[2]>["record"]>();
  record.mockResolvedValue("pending");
  const opts={secret:key,publisherId:3071,site:"freearn-qa",record};
  const go=(p:unknown=event) => {
    const b=buf(p);
    return receiveMoneyRainQa(b,signature(b),opts);
  };
  return {record,opts,go};
}
describe("MoneyRain signed QA intake adapter", () => {
  it("verifies the raw signed body and passes exact whole units to persistence", async () => {
    const {record,go}=setup();
    expect(await go()).toEqual({status:200,outcome:"pending"});
    expect(record).toHaveBeenCalledWith("1234","qa-alfa","7001");
  });
  it("rejects altered or unsigned requests without touching persistence", async () => {
    const {record,opts}=setup();
    expect(await receiveMoneyRainQa(buf(event),null,opts)).toMatchObject({status:403});
    expect(await receiveMoneyRainQa(buf({...event,view_id:1235}),signature(buf(event)),opts)).toMatchObject({status:403});
    expect(record).not.toHaveBeenCalled();
  });
  it("never passes foreign publishers, real accounts, reversals, or non-hourly events", async () => {
    const {record,go}=setup();
    for(const override of [{site:"live"}, {publisher_id:9}, {external_uid:"someone"}, {ad_type:"ptc"},
      {status:"reversed"},{reward_usdt:"1e-4"},{reward_usdt:"0.000000001"},{view_id:Number.MAX_SAFE_INTEGER+1}]) {
      expect(await go({...event,...override})).toMatchObject({status:422});
    }
    expect(record).not.toHaveBeenCalled();
  });
  it("acknowledges duplicates but never turns a conflict, disabled pilot, or storage failure into success", async () => {
    const {record,go}=setup();
    record.mockResolvedValueOnce("duplicate").mockResolvedValueOnce("conflict").mockResolvedValueOnce("disabled")
      .mockRejectedValueOnce(new Error("db offline"));
    expect(await go()).toEqual({status:200,outcome:"duplicate"});
    expect(await go()).toEqual({status:409,outcome:"conflict"});
    expect(await go()).toEqual({status:503,outcome:"disabled"});
    expect(await go()).toEqual({status:503,outcome:"unavailable"});
  });
});
