import { describe, expect, it } from "vitest";
import { fractionalAmount } from "./fractional";

describe("wallet fractional rewards", () => {
  const half = (...values: number[]) =>
    fractionalAmount(values, BigInt(2_000_000), 9, BigInt(5));
  const offer = (...values: number[]) =>
    fractionalAmount(values, BigInt(10_000), 6);

  it("shows all five verified Oiii rewards without rounding", () => {
    expect(half(175000, 175000, 175000, 175000, 140000)).toBe("0.0042");
    expect(half(1)).toBe("0.000000005");
  });

  it("omits a full cent already credited and only displays its remainder", () => {
    expect(half(2_000_000)).toBeNull();
    expect(half(2_175_000)).toBe("0.000875");
  });

  it("keeps Offerwall.GG's scale and incorporates reversals", () => {
    expect(offer(210)).toBe("0.00021");
    expect(offer(10_210, -210)).toBeNull();
    expect(offer(5, -5)).toBeNull();
  });

  it("does not display absent or invalid data as earnings", () => {
    expect(offer()).toBeNull();
    expect(fractionalAmount(["broken"], BigInt(10_000), 6)).toBeNull();
  });
});
