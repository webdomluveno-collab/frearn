import { describe, expect, it, vi } from "vitest";
import { calculateReferralMilestones, isReferralProgramEnabled, parseReferralCode } from "./policy";

describe("Referral policy", () => {
  it("requires the explicit server flag", () => {
    for (const value of [undefined, "", "1", "TRUE", "false"]) {
      vi.stubEnv("REFERRAL_PROGRAM_ENABLED", value);
      expect(isReferralProgramEnabled()).toBe(false);
    }
    vi.stubEnv("REFERRAL_PROGRAM_ENABLED","true");
    expect(isReferralProgramEnabled()).toBe(true);
    vi.unstubAllEnvs();
  });
  it("accepts only one opaque token, never raw IDs, duplicate query params, objects or oversized input", () => {
    expect(parseReferralCode("a1".repeat(16))).toBe("a1".repeat(16));
    for (const value of [null, undefined, ["a1".repeat(16)], {"x":1}, 100, "A".repeat(32), "a".repeat(32)+"\n", "a".repeat(33), "00000000-0000-4000-8000-000000000001"]) expect(parseReferralCode(value)).toBeNull();
  });
  it("awards hypothetical completed milestones per member, not partial or pooled earnings", () => {
    expect(calculateReferralMilestones(999)).toEqual({completed:0,theoreticalRewardCents:0,remainderCents:999,centsToNext:1});
    expect(calculateReferralMilestones(1000)).toEqual({completed:1,theoreticalRewardCents:50,remainderCents:0,centsToNext:1000});
    expect(calculateReferralMilestones(2999)).toEqual({completed:2,theoreticalRewardCents:100,remainderCents:999,centsToNext:1});
    expect([600,600].reduce((sum,cents)=>sum+calculateReferralMilestones(cents).theoreticalRewardCents,0)).toBe(0);
    expect(calculateReferralMilestones(-500).theoreticalRewardCents).toBe(0);
    for (const value of [1.01, NaN, Infinity, Number.MAX_SAFE_INTEGER+1]) expect(()=>calculateReferralMilestones(value)).toThrow();
  });
});
