import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { receiveBitcoTasksTest } from "./qa";

const origin = "https://deploy-preview-100--freearn.netlify.app";
const id = "btqa_" + "ca".repeat(16);
const secret = "local-test-fixture-not-a-production-key";
const env = { BITCOTASKS_QA_ORIGIN: origin, BITCOTASKS_QA_SUBID: id, BITCOTASKS_QA_SECRET: secret };
const path = "/api/providers/bitcotasks/test-postback";
const defaultFields = { subId: id, transId: "XX-12345678", reward: "0.010", status: "1", debug: "1" };
function form(overrides: Record<string, string> = {}) {
  const f = { ...defaultFields, ...overrides };
  const signature = overrides.signature ?? createHash("md5").update(f.subId + f.transId + f.reward + secret).digest("hex");
  return new URLSearchParams({ ...f, signature });
}
function post(body = form(), options: { host?: string; query?: string; method?: string } = {}) {
  return new Request(origin + path + (options.query || ""), {
    method: options.method ?? "POST",
    body: options.method === "GET" ? undefined : body,
    headers: { host: options.host ?? new URL(origin).host },
  });
}
describe("isolated BitcoTasks test postback", () => {
  it("acknowledges exact, signed synthetic credit and reversal with lowercase ok", async () => {
    for (const status of ["1", "2"]) {
      const r = await receiveBitcoTasksTest(post(form({ status })), env);
      expect(r.status).toBe(200);
      expect(await r.text()).toBe("ok");
    }
  });
  it("excludes production, wrong previews, missing setup, and non-POST requests", async () => {
    for (const host of ["freearn.online", "deploy-preview-101--freearn.netlify.app"]) {
      expect((await receiveBitcoTasksTest(post(form(), { host }), env)).status).toBe(404);
    }
    expect((await receiveBitcoTasksTest(post(), {})).status).toBe(404);
    expect((await receiveBitcoTasksTest(post(form(), { method: "GET" }), env)).status).toBe(404);
  });
  it("does not trim or alter the exact test ID, and rejects live events", async () => {
    const cases: Record<string, string>[] = [{ subId: id.toUpperCase() }, { subId: id + " " }, { subId: id + "9" }, { debug: "0" }];
    for (const invalid of cases) {
      expect((await receiveBitcoTasksTest(post(form(invalid)), env)).status).toBe(400);
    }
  });
  it("rejects an incorrect signature even when its syntax is valid", async () => {
    expect((await receiveBitcoTasksTest(post(form({ signature: "3".repeat(32) })), env)).status).toBe(403);
  });
  it("rejects conflicting values and duplicate keys instead of choosing one", async () => {
    expect((await receiveBitcoTasksTest(post(form(), { query: "?status=2" }), env)).status).toBe(400);
    const duplicate = form();
    duplicate.append("transId", defaultFields.transId);
    expect((await receiveBitcoTasksTest(post(duplicate), env)).status).toBe(400);
    expect((await receiveBitcoTasksTest(post(form(), { query: "?status=1" }), env)).status).toBe(200);
  });
  it("rejects an oversized body without ingesting it all", async () => {
    const oversized = form();
    oversized.append("offer_name", "a".repeat(16_384));
    expect((await receiveBitcoTasksTest(post(oversized), env)).status).toBe(400);
  });
});
