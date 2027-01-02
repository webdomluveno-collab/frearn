import { describe, expect, it } from "vitest";
import { dailyEligibleCents, dailyNetCents, dailyTarget, utcDayBounds } from "./daily-goal";

const now = new Date("2027-01-02T15:00:00Z");
const row = (type: string, amount_cents: number, status = "confirmed", created_at = "2027-01-02T12:00:00Z") =>
  ({ type, amount_cents, status, created_at });

describe("personal daily goal", () => {
  it("uses UTC midnight boundaries rather than server locale", () => {
    expect(utcDayBounds(new Date("2027-01-02T00:01:00+01:00"))).toEqual({
      start: "2027-01-01T00:00:00.000Z", end: "2027-01-02T00:00:00.000Z",
    });
  });
  it("counts net confirmed provider ledger credits only", () => {
    expect(dailyEligibleCents([
      row("survey_reward", 50),
      row("offer_reward", 30),
      row("reversal", -15),
      row("survey_reward", 100, "pending"),
      row("survey_reward", 100, "reversed"),
      row("referral_reward", 60),
      row("adjustment", 50),
      row("withdrawal", -50),
      row("survey_reward", 100, "confirmed", "2027-01-01T23:59:59Z"),
      row("survey_reward", 100, "confirmed", "2027-01-03T00:00:00Z"),
      row("survey_reward", 0.1),
      row("reversal", 10),
    ], now)).toBe(65);
  });
  it("clamps displayed progress only after summing debits", () => {
    expect(dailyNetCents([row("reversal", -100)], now)).toBe(-100);
    expect(dailyEligibleCents([row("reversal", -100)], now)).toBe(0);
  });
  it("only accepts the four personal goal choices", () => {
    expect([50, "100", 200, "500"].map(dailyTarget)).toEqual([50,100,200,500]);
    expect([null, "42", "Infinity", 0, {}, -500].map(dailyTarget)).toEqual([100,100,100,100,100,100]);
  });
});
