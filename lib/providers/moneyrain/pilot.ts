/** Dry run only. Does not read or write balances, call a provider, or accept a webhook. */
export const PILOT_LIMITS = {
  users: ["qa-alfa", "qa-beta", "qa-gama"] as const,
  perUser: 2,
  perRewardUnits: BigInt(100_000), // 0.00100000 USDT in 10^-8 units
  totalUnits: BigInt(600_000), // 0.00600000 USDT in 10^-8 units
} as const;

export type PilotEvent = Readonly<{
  viewId: string;
  user: string;
  amountUsdt: string;
  kind: string;
  status: string;
}>;

export type EntryDecision = "counted" | "duplicate" | "conflict" | "ineligible" | "invalid" | "cap";
const ZERO = BigInt(0);
const TWO = BigInt(2);
const CENT_HALF_UNITS = BigInt(2_000_000);

function amountUnits(value: string) {
  const match = /^(0|[1-9]\d{0,7})(?:\.(\d{1,8}))?(?![\s\S])/.exec(value);
  return match ? BigInt(match[1] + (match[2] ?? "").padEnd(8, "0")) : null;
}

function packShare(halfUnits: bigint) {
  return {
    amount: formatHalfUnits(halfUnits),
    wholeCents: String(halfUnits / CENT_HALF_UNITS),
    carryBelowCent: formatHalfUnits(halfUnits % CENT_HALF_UNITS),
  };
}

function formatHalfUnits(value: bigint) {
  const units9 = (value * BigInt(5)).toString().padStart(10, "0");
  return units9.slice(0, -9) + "." + units9.slice(-9);
}

export function previewMoneyRainPilot(events: readonly PilotEvent[]) {
  // Preview input is capped and all events are replayed together; never use this
  // in-memory map as a production store. IDs from conflicts cannot add money.
  if (events.length > 100) throw new RangeError("At most 100 preview events");
  const byUser = new Map<string, { count: number; halfUnits: bigint }>(
    PILOT_LIMITS.users.map((user) => [user, { count: 0, halfUnits: ZERO }]),
  );
  const unique = new Map<string, string>();
  let total = ZERO;
  const rows = events.map((e): { event: PilotEvent; decision: EntryDecision } => {
    const result = (decision: EntryDecision) => ({ event: e, decision });
    if (!/^[1-9]\d{0,18}(?![\s\S])/.test(e.viewId)) return result("invalid");
    const amount = amountUnits(e.amountUsdt);
    if (amount === null || amount <= ZERO) return result("invalid");
    const fingerprint = JSON.stringify([e.user, String(amount), e.kind, e.status]);
    const prior = unique.get(e.viewId);
    if (prior !== undefined) return result(prior === fingerprint ? "duplicate" : "conflict");
    const record = byUser.get(e.user);
    if (!record || e.status !== "completed" || e.kind !== "hourly") return result("ineligible");
    if (record.count >= PILOT_LIMITS.perUser || amount > PILOT_LIMITS.perRewardUnits ||
        total + amount > PILOT_LIMITS.totalUnits) return result("cap");
    unique.set(e.viewId, fingerprint);
    // One publisher 10^-8 unit equals two of our half units, one per side.
    // Even an odd unit can be split precisely, with no float or cent rounding.
    record.count += 1;
    record.halfUnits += amount;
    total += amount;
    return result("counted");
  });
  return {
    rows,
    grossUsdt: formatHalfUnits(total * TWO),
    freearn: packShare(total),
    users: [...byUser.entries()].map(([user, record]) => ({
      user, count: record.count, ...packShare(record.halfUnits),
    })),
  };
}

export const PILOT_EXAMPLE: readonly PilotEvent[] = [
  {viewId:"101",user:"qa-alfa",amountUsdt:"0.00007000",kind:"hourly",status:"completed"},
  {viewId:"101",user:"qa-alfa",amountUsdt:"0.00007",kind:"hourly",status:"completed"},
  {viewId:"102",user:"qa-alfa",amountUsdt:"0.00000001",kind:"hourly",status:"completed"},
  {viewId:"103",user:"qa-alfa",amountUsdt:"0.00007",kind:"hourly",status:"completed"},
  {viewId:"104",user:"qa-beta",amountUsdt:"0.00007",kind:"hourly",status:"completed"},
];
