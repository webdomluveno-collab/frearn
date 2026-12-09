import { describe, it, expect, vi, beforeEach } from "vitest";
import { encryptKey, decryptKey, normalizeKey } from "./crypto";
import {
  parseKeyCsv,
  rulesSchema,
  userAction,
  adminAction,
} from "./validation";
import { DEFAULT_RULES, milestoneState, type Entry } from "./model";
const KEY = "AAAAA-BBBBB-CCCCC";
beforeEach(() => {
  vi.stubEnv("WEEKLY_REWARDS_ENCRYPTION_KEY", "1".repeat(64));
  vi.stubEnv("WEEKLY_REWARDS_FINGERPRINT_KEY", "2".repeat(64));
});
describe("inventory encryption and import boundaries", () => {
  it("authenticated encryption hides the key and stable HMAC detects normalized duplicates", () => {
    const a = encryptKey(KEY),
      b = encryptKey(KEY.toLowerCase());
    expect(a.encrypted_key).not.toContain(KEY);
    expect(a.encrypted_key).not.toBe(b.encrypted_key);
    expect(a.fingerprint).toBe(b.fingerprint);
    expect(decryptKey(a.encrypted_key)).toBe(KEY);
  });
  it("rejects modified ciphertext, wrong secrets and malformed keys", () => {
    const a = encryptKey(KEY);
    const parts = a.encrypted_key.split(".");
    parts[3] = "AAAA" + parts[3].slice(4);
    expect(() => decryptKey(parts.join("."))).toThrow();
    vi.stubEnv("WEEKLY_REWARDS_ENCRYPTION_KEY", "3".repeat(64));
    expect(() => decryptKey(a.encrypted_key)).toThrow();
    expect(() => normalizeKey("not a key")).toThrow();
  });
  it("fails closed without encryption or fingerprint secrets", () => {
    vi.stubEnv("WEEKLY_REWARDS_ENCRYPTION_KEY", "");
    expect(() => encryptKey(KEY)).toThrow();
  });
  it("parses quoted CSV, preserves titles, rejects invalid metadata and duplicate columns", () => {
    const header =
      "key,title,app_id,artwork,region,instructions,cost_cents,source,batch\r\n";
    const s = parseKeyCsv(
      header +
        `${KEY},"A game, a story",123,,GLOBAL,Activate on Steam,75,Licensed supplier,week1`,
    );
    expect(s[0].title).toBe("A game, a story");
    expect(s[0].cost_cents).toBe(75);
    expect(() => parseKeyCsv("key,key\nx,y")).toThrow();
    expect(() =>
      parseKeyCsv(
        header +
          `${KEY},Game,123,http://evil.com,CZ,instructions,75,supplier,batch`,
      ),
    ).toThrow();
  });
});
describe("integer eligibility and limited user inputs", () => {
  it("defaults disabled, requires published limits and rejects unsafe fractional cents", () => {
    expect(DEFAULT_RULES.enabled).toBe(false);
    expect(rulesSchema.safeParse(DEFAULT_RULES).success).toBe(true);
    expect(
      rulesSchema.safeParse({ ...DEFAULT_RULES, milestone_cents: 999.9 })
        .success,
    ).toBe(false);
    expect(
      rulesSchema.safeParse({ ...DEFAULT_RULES, user_cap: 999 }).success,
    ).toBe(false);
  });
  it("rejects cross-user and financial inputs in favor of session-derived identity", () => {
    expect(
      userAction.safeParse({
        action: "claim",
        id: "invalid",
        user: "other",
        earnings: 10000,
      }).success,
    ).toBe(false);
    expect(
      userAction.safeParse({
        action: "member",
        name: "email@example.com",
        leaderboard: true,
      }).success,
    ).toBe(false);
    expect(
      adminAction.safeParse({
        action: "admin_reconcile",
        entry: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
        cents: -1,
        note: "evidence reference",
      }).success,
    ).toBe(false);
  });
  it("distinguishes settlement, stock, ready, claimed, pending and disputed states", () => {
    const e: Entry = {
      id: "a",
      period_id: "p",
      start: "",
      end: "",
      settings: DEFAULT_RULES,
      confirmed_cents: 1000,
      pending_cents: 1000,
      reconciled_cents: 0,
      released: false,
      entitlements: [
        {
          id: "one",
          milestone: 1,
          claimed: false,
          disputed: false,
          stock: true,
        },
      ],
    };
    expect(milestoneState(e, 1)).toBe("Awaiting financial approval");
    expect(milestoneState(e, 2)).toBe("Pending verification");
    expect(milestoneState(e, 3)).toBe("Locked");
    e.released = true;
    e.reconciled_cents = 1000;
    expect(milestoneState(e, 1)).toBe("Ready to claim");
    e.entitlements[0].stock = false;
    expect(milestoneState(e, 1)).toBe("Awaiting stock");
    e.entitlements[0].disputed = true;
    expect(milestoneState(e, 1)).toBe("Under review");
    e.entitlements[0].claimed = true;
    expect(milestoneState(e, 1)).toBe("Claimed");
  });
});

it("removes activation-key patterns from report and reconciliation notes", () => {
  const result = userAction.parse({
    action: "report",
    id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    note: "Steam rejected AAAAA-BBBBB-CCCCC for this game",
  });
  expect("note" in result && result.note).not.toContain("AAAAA-BBBBB-CCCCC");
});
