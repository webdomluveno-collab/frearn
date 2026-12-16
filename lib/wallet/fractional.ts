export type FractionalReward = {
  provider: "Oiii" | "MoneyRain" | "Offerwall.GG";
  amount: string;
};

/** The remainder is per provider; combining remainders must not release a cent. */
export function fractionalAmount(values: readonly unknown[], wholeCentUnits: bigint, decimals: number, scale = BigInt(1)): string | null {
  let total = BigInt(0);
  for (const value of values) {
    if (typeof value !== "string" && (typeof value !== "number" || !Number.isSafeInteger(value)))
      return null;
    if (!/^-?\d+$/.test(String(value))) return null;
    total += BigInt(value);
  }
  if (total <= BigInt(0)) return null;
  const remainder = total % wholeCentUnits;
  if (!remainder) return null;
  const digits = (remainder * scale).toString().padStart(decimals, "0").replace(/0+$/, "");
  return "0." + digits;
}
