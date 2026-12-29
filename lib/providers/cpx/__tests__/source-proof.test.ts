import { describe, expect, it, vi } from "vitest";
import { CPX_PROOF_HEADER, config, gateCpxPostback, makeCpxSourceProof, normalizeCpxAddress, verifyCpxSourceProof } from "@/netlify/edge-functions/cpx-postback-ip";

const secret = "local-test-secret";
const base = "https://freearn.test/api/providers/cpx/postback";
const callback = new Request(base + "?status=1&trans_id=synthetic&amount_local=0.3500");

describe("CPX source gate", () => {
  it.each([
    ["157.90.97.92", "157.90.97.92"],
    ["2a01:4f8:d0a:30ff::2", "2a01:4f8:d0a:30ff::2"],
    ["2A01:04F8:0D0A:30FF:0:0:0:0002", "2a01:4f8:d0a:30ff::2"],
    ["::ffff:157.90.97.92", "157.90.97.92"],
  ])("authorizes a provider connection %s", async (ip, normalized) => {
    const next = vi.fn(async (request: Request) => new Response(await verifyCpxSourceProof(request, secret)));
    const response = await gateCpxPostback(callback, { ip, next }, secret);
    expect(normalizeCpxAddress(ip)).toBe(normalized);
    expect(await response.text()).toBe(normalized);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it.each([undefined, "", "192.0.2.1", "2001:db8::1", "157.90.97.92, 192.0.2.1", "157.90.97.93", "[2a01:4f8:d0a:30ff::2]"])(
    "rejects a missing/unlisted/invalid connection: %s despite spoofed headers",
    async ip => {
      const next = vi.fn();
      const request = new Request(callback, { headers: {
        "x-forwarded-for": "157.90.97.92",
        "x-nf-client-connection-ip": "157.90.97.92",
        [CPX_PROOF_HEADER]: await makeCpxSourceProof(callback, "157.90.97.92", secret),
      } });
      expect((await gateCpxPostback(request, { ip, next }, secret)).status).toBe(403);
      expect(next).not.toHaveBeenCalled();
    },
  );

  it("replaces a client proof and binds every parameter to the source", async () => {
    const request = new Request(callback, {headers: {[CPX_PROOF_HEADER]: "spoof"}});
    const next = vi.fn(async (forwarded: Request) => {
      expect(forwarded.headers.get(CPX_PROOF_HEADER)).not.toBe("spoof");
      expect(await verifyCpxSourceProof(forwarded, secret)).toBe("157.90.97.92");
      const modified = new Request(base + "?status=2&trans_id=synthetic&amount_local=0.3500", {headers: forwarded.headers});
      expect(await verifyCpxSourceProof(modified, secret)).toBeNull();
      expect(await verifyCpxSourceProof(forwarded, "wrong secret")).toBeNull();
      return new Response("1");
    });
    expect(await (await gateCpxPostback(request, {ip: "157.90.97.92", next}, secret)).text()).toBe("1");
  });

  it("rejects expired, malformed or missing proof", async () => {
    const now = Date.now();
    const expired = await makeCpxSourceProof(callback, "157.90.97.92", secret, now - 121_000);
    const bad = new Request(callback, {headers: {[CPX_PROOF_HEADER]: expired}});
    expect(await verifyCpxSourceProof(bad, secret, now)).toBeNull();
    expect(await verifyCpxSourceProof(callback, secret, now)).toBeNull();
    expect(await verifyCpxSourceProof(new Request(callback, {headers: {[CPX_PROOF_HEADER]: "bad"}}), secret, now)).toBeNull();
  });

  it("fails closed if a provider sends a wrong method or no key is configured", async () => {
    const next = vi.fn();
    expect((await gateCpxPostback(new Request(base, { method: "POST" }), {ip: "157.90.97.92", next}, secret)).status).toBe(405);
    expect((await gateCpxPostback(callback, {ip: "157.90.97.92", next}, undefined)).status).toBe(503);
    expect(next).not.toHaveBeenCalled();
  });

  it("limits the edge function to the CPX callback", () => {
    const pattern = new RegExp(config.pattern);
    expect(pattern.test("/api/providers/cpx/postback")).toBe(true);
    expect(pattern.test("/api/providers/cpx/postback/")).toBe(true);
    expect(pattern.test("/api/providers/oiii/postback")).toBe(false);
    expect(pattern.test("/dashboard/earn")).toBe(false);
    expect(config.onError).toBe("fail");
  });
});
