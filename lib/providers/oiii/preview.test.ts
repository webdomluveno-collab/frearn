import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildOiiiPreview, getOiiiPreviewConfig } from "./preview";
import { POST } from "@/app/api/providers/oiii/postback/route";

const host = "deploy-preview-123--freearn.netlify.app";
const origin = "https://" + host;
const secret = "local-test-secret-only";
const env = {
  NODE_ENV: "production" as const,
  OIII_PREVIEW_ENABLED: "true",
  OIII_PREVIEW_ORIGIN: origin,
  OIII_PLACEMENT_KEY: "test-placement",
  OIII_POSTBACK_SECRET: secret,
};
const { subId } = buildOiiiPreview("test-placement", secret, "admin-uuid");

function testEvent(overrides: Record<string, string> = {}) {
  const values = { subId, transId: "TEST-1", reward: "001.50", status: "1", debug: "1", ...overrides };
  const signature = createHash("md5").update(values.subId + values.transId + values.reward + secret).digest("hex");
  return new URLSearchParams({ signature, ...values });
}

function request(form: URLSearchParams, query?: URLSearchParams, h = host) {
  return new Request(origin + "/api/providers/oiii/postback" + (query ? "?" + query : ""), {
    method: "POST",
    headers: { host: h },
    body: form,
  });
}

afterEach(() => vi.unstubAllEnvs());

describe("Oiii preview configuration", () => {
  it("allows only the exact configured preview host", () => {
    expect(getOiiiPreviewConfig(host, env)?.placement).toBe("test-placement");
    for (const other of [null, "freearn.online", "deploy-preview-124--freearn.netlify.app", "freearn.netlify.app"]) {
      expect(getOiiiPreviewConfig(other, env)).toBeNull();
    }
    expect(getOiiiPreviewConfig("freearn.online", { ...env, OIII_PREVIEW_ORIGIN: "https://freearn.online" })).toBeNull();
  });

  it("defaults off and rejects missing or invalid values", () => {
    expect(getOiiiPreviewConfig(host, { ...env, OIII_PREVIEW_ENABLED: undefined })).toBeNull();
    expect(getOiiiPreviewConfig(host, { ...env, OIII_POSTBACK_SECRET: undefined })).toBeNull();
    expect(getOiiiPreviewConfig(host, { ...env, OIII_PLACEMENT_KEY: "in/valid" })).toBeNull();
  });

  it("never enables localhost outside development", () => {
    const local = { ...env, OIII_PREVIEW_ORIGIN: "http://localhost:3000" };
    expect(getOiiiPreviewConfig("localhost:3000", local)).toBeNull();
    expect(getOiiiPreviewConfig("localhost:3000", { ...local, NODE_ENV: "development" })).not.toBeNull();
  });

  it("derives non-identifying and admin-specific test IDs", () => {
    const first = buildOiiiPreview("test-placement", secret, "admin-uuid");
    expect(first.subId).toMatch(/^preview_[a-f0-9]{40}$/);
    expect(first.url).toBe("https://oiii.si/offerwall/test-placement/" + first.subId);
    expect(first.url).not.toContain("admin-uuid");
    expect(first.url).not.toContain(secret);
    expect(buildOiiiPreview("test-placement", secret, "other-admin").subId).not.toBe(first.subId);
  });
});

describe("Oiii test callback", () => {
  function enable() {
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
  }

  it("acknowledges test credit and reversal with the exact provider response", async () => {
    enable();
    for (const status of ["1", "2"]) {
      const form = testEvent({ status });
      const response = await POST(request(form, form));
      expect(response.status).toBe(200);
      expect(await response.text()).toBe("ok");
      expect(response.headers.get("cache-control")).toBe("no-store");
    }
  });

  it("does not acknowledge live, unsigned or malformed events", async () => {
    enable();
    expect((await POST(request(testEvent({ debug: "0" })))).status).toBe(400);
    expect((await POST(request(testEvent({ subId: "regular-user" })))).status).toBe(400);
    expect((await POST(request(testEvent({ reward: "-1" })))).status).toBe(400);
    expect((await POST(request(testEvent({ signature: "0".repeat(32) })))).status).toBe(403);
  });

  it("rejects duplicated fields and conflicting copies", async () => {
    enable();
    const duplicate = testEvent();
    duplicate.append("status", "1");
    expect((await POST(request(duplicate))).status).toBe(400);
    expect((await POST(request(testEvent(), new URLSearchParams({ status: "2" })))).status).toBe(400);
  });

  it("rejects oversized payloads and blocks disabled and production callers", async () => {
    enable();
    const long = testEvent();
    long.set("offer_name", "a".repeat(17_000));
    expect((await POST(request(long))).status).toBe(400);
    expect((await POST(request(testEvent(), undefined, "freearn.online"))).status).toBe(404);
    vi.stubEnv("OIII_PREVIEW_ENABLED", "false");
    expect((await POST(request(testEvent()))).status).toBe(404);
  });
});
