import { describe, expect, it } from "vitest";
import { PILOT_EXAMPLE, previewMoneyRainPilot, type PilotEvent } from "./pilot";

const first = PILOT_EXAMPLE[0];
function make(overrides: Partial<PilotEvent> = {}): PilotEvent { return { ...first, ...overrides }; }

describe("isolated MoneyRain dry run", () => {
  it("counts an identical retry only once across equivalent decimal spellings", () => {
    const val = previewMoneyRainPilot([first, make({ amountUsdt: "0.00007" })]);
    expect(val.rows.map((r) => r.decision)).toEqual(["counted", "duplicate"]);
    expect(val.users[0]).toMatchObject({ count: 1, amount: "0.000035000", carryBelowCent: "0.000035000", wholeCents: "0" });
    expect(val.freearn.amount).toBe("0.000035000");
  });

  it("rejects a conflicting reuse of the same view across users and amounts", () => {
    const val = previewMoneyRainPilot([first, make({ user: "qa-beta" }), make({ amountUsdt: "0.00006" })]);
    expect(val.rows.map((r) => r.decision)).toEqual(["counted", "conflict", "conflict"]);
    expect(val.grossUsdt).toBe("0.000070000");
  });

  it("splits an odd provider unit exactly, and carries sub-cent amounts", () => {
    const val = previewMoneyRainPilot([first, make({ viewId: "102", amountUsdt: "0.00000001" })]);
    expect(val.grossUsdt).toBe("0.000070010");
    expect(val.freearn.amount).toBe("0.000035005");
    expect(val.users[0].carryBelowCent).toBe("0.000035005");
  });

  it("caps each test user and never allows non-hourly or unknown users", () => {
    const val = previewMoneyRainPilot([...PILOT_EXAMPLE, make({ viewId: "105", kind: "ptc" }),
      make({ viewId: "106", status: "pending" }), make({ viewId:"107", user:"non-test" })]);
    expect(val.rows.map((r) => r.decision)).toEqual([
      "counted", "duplicate", "counted", "cap", "counted", "ineligible", "ineligible", "ineligible",
    ]);
  });

  it("enforces the project-wide ceiling and one-event limit", () => {
    let n = 0;
    const valid = ["qa-alfa", "qa-beta", "qa-gama"].flatMap((user) => [0, 1].map(() =>
      make({ user, viewId: String(++n), amountUsdt: "0.001" })));
    const val = previewMoneyRainPilot([...valid, make({ viewId: "7", amountUsdt: "0.00100001" })]);
    expect(val.rows.at(-1)?.decision).toBe("cap");
    expect(val.grossUsdt).toBe("0.006000000");
    expect(val.freearn.amount).toBe("0.003000000");
  });

  it("rejects negative values, exponent notation, excess precision, zero, and malformed IDs", () => {
    const val = previewMoneyRainPilot([
      ...["-0.1", "1e-8", "0.000000001", "0", "0.01\n"].map((amountUsdt) => make({ amountUsdt })),
      make({ viewId: "1.1" }),
    ]);
    expect(val.rows.every((r) => r.decision === "invalid")).toBe(true);
    expect(val.grossUsdt).toBe("0.000000000");
  });

  it("bounds input size and has no state between sessions", () => {
    expect(() => previewMoneyRainPilot(Array(101).fill(first))).toThrow(RangeError);
    expect(previewMoneyRainPilot([first])).toEqual(previewMoneyRainPilot([first]));
    expect(previewMoneyRainPilot([]).grossUsdt).toBe("0.000000000");
  });
});
