import { createHash } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { inspectOiii, OIII_CALLBACK_PATH, OIII_SOURCE_IP, oiiiConfig, oiiiUsd, oiiiWallUrl } from "./transport";
import handle from "../../../netlify/functions/oiii-postback";

const secret = "local-testing-only-oiii-fixture";
const uid = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const signed = createHash("md5").update(uid + "DEMO-SURVEY" + "0.01" + secret).digest("hex");
const fields = {subId: uid, transId: "DEMO-SURVEY", reward: "0.01", payout: "0.02000000", offer_type: "survey", status: "1", debug: "0", signature: signed};
const live = "freearn.online";
const qa = "freearn-oiii-qa.netlify.app";
const liveDb = "https://trdawtkflhcuyfrdgywy.supabase.co";
const qaDb = "https://zcjucalejuuxgugwzcuw.supabase.co";
const base = { OIII_POSTBACK_ENABLED: "true", OIII_WALL_KEY: "qa-fixture", OIII_POSTBACK_SECRET: secret, SUPABASE_SERVICE_ROLE_KEY: "local-fixture", OIII_QA_HOST: qa };
const rpcFetch = vi.hoisted(() => vi.fn());
// The production receiver uses direct PostgREST fetch, not the SDK client.
// Always stub fetch; these synthetic requests must never touch a real project.
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); rpcFetch.mockReset(); });

function request(overrides: Partial<typeof fields> = {}, host = live, query = "", headers: Record<string,string> = {}) {
  return new Request("https://" + host + OIII_CALLBACK_PATH + query, {
    method: "POST", headers, body: new URLSearchParams({...fields, ...overrides}),
  });
}

it("records precise USD units and formats an exact half without premature rounding", async () => {
  const result = await inspectOiii(request(), secret);
  expect(result).toEqual({ code: 200, event: {p_trans_id: "DEMO-SURVEY", p_external_uid: uid, p_gross_units: "2000000", p_reversed: false} });
  expect(oiiiUsd("7", true)).toBe("0.000000035");
  expect(oiiiWallUrl("qa-fixture", uid)).toMatch(/\?tab=surveys$/);
});

it("rejects malformed, ambiguous or non-survey messages", async () => {
  expect(await inspectOiii(request({signature: "0".repeat(32)}), secret)).toEqual({code: 403});
  expect(await inspectOiii(request({}, live, "?status=2"), secret)).toEqual({code: 400});
  expect(await inspectOiii(request({offer_type: "ptc"}), secret)).toEqual({code: 400});
  expect(await inspectOiii(request({payout: "0.01e1"}), secret)).toEqual({code: 400});
});

it("pins the correct host and database, disabled by default", () => {
  expect(oiiiConfig(live, {...base, NEXT_PUBLIC_SUPABASE_URL:liveDb})?.scope).toBe("live");
  expect(oiiiConfig(qa, {...base, NEXT_PUBLIC_SUPABASE_URL:qaDb})?.scope).toBe("qa");
  expect(oiiiConfig(live, {...base, NEXT_PUBLIC_SUPABASE_URL:qaDb})).toBeNull();
  expect(oiiiConfig(qa, {...base, NEXT_PUBLIC_SUPABASE_URL:liveDb})).toBeNull();
  expect(oiiiConfig("frearn.online", {...base, NEXT_PUBLIC_SUPABASE_URL:liveDb})).toBeNull();
  expect(oiiiConfig(live, {...base, OIII_POSTBACK_ENABLED:"false", NEXT_PUBLIC_SUPABASE_URL:liveDb})).toBeNull();
});

it("uses the trusted runtime IP, and official dashboard tests write nothing", async () => {
  vi.stubGlobal("fetch", rpcFetch);
  for (const [k,v] of Object.entries({...base, NEXT_PUBLIC_SUPABASE_URL: qaDb})) vi.stubEnv(k,v);
  expect((await handle(request({debug:"1"}, qa, "", {"x-forwarded-for": OIII_SOURCE_IP}), {ip:"203.0.113.1"})).status).toBe(403);
  const test = await handle(request({debug:"1"}, qa), {ip:OIII_SOURCE_IP});
  expect([test.status, await test.text()]).toEqual([200, "ok"]);
  expect((await handle(request({}, qa), {ip:OIII_SOURCE_IP})).status).toBe(400);
  expect(rpcFetch).not.toHaveBeenCalled();
});

it("writes only to the review RPC; duplicate, reversal and retry responses are explicit", async () => {
  for (const [k,v] of Object.entries({...base, NEXT_PUBLIC_SUPABASE_URL: liveDb})) vi.stubEnv(k,v);
  vi.stubGlobal("fetch", rpcFetch);
  rpcFetch.mockResolvedValueOnce(Response.json("pending"))
    .mockResolvedValueOnce(Response.json("duplicate"))
    .mockResolvedValueOnce(Response.json("reversal_pending"))
    .mockResolvedValueOnce(Response.json({code:"PGRST001"}, {status:503}));
  for (const status of ["1","1","2"]) {
    const reply = await handle(request({status}), {ip:OIII_SOURCE_IP});
    expect([reply.status, await reply.text()]).toEqual([200,"ok"]);
  }
  expect(rpcFetch).toHaveBeenCalledTimes(3);
  const [endpoint, init] = rpcFetch.mock.lastCall!;
  expect(String(endpoint)).toBe(liveDb + "/rest/v1/rpc/record_oiii_review");
  expect(JSON.parse(init.body)).toEqual(expect.objectContaining({p_reversed:true}));
  expect(init.method).toBe("POST");
  expect((await handle(request(), {ip:OIII_SOURCE_IP})).status).toBe(503);
});
