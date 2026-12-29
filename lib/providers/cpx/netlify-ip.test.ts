import { describe, expect, it } from "vitest";
import protectCpx, { config } from "@/netlify/edge-functions/cpx-postback-ip";

const request = new Request("https://example.test/api/providers/cpx/postback");

describe("CPX source IP gate", () => {
  it.each([
    "157.90.97.92", "2a01:4f8:d0a:30ff::2",
    "2A01:04F8:0D0A:30FF:0:0:0:0002", "::ffff:157.90.97.92",
  ])("passes a CPX address to the signature check: %s", (ip) => {
    expect(protectCpx(request, { ip })).toBeUndefined();
  });

  it.each([undefined, "", "192.0.2.1", "2001:db8::1", "157.90.97.92, 192.0.2.1"])(
    "denies an absent, unlisted, or invalid address: %s",
    async (ip) => {
      const result = protectCpx(request, { ip });
      expect(result?.status).toBe(403);
      expect(await result?.text()).toBe("0");
    },
  );

  it("only scopes the gate to the CPX postback", () => {
    const pattern = new RegExp(config.pattern);
    expect(pattern.test("/api/providers/cpx/postback")).toBe(true);
    expect(pattern.test("/api/providers/cpx/postback/")).toBe(true);
    expect(pattern.test("/api/providers/oiii/postback")).toBe(false);
    expect(pattern.test("/")).toBe(false);
    expect(config.onError).toBe("fail");
  });
});
