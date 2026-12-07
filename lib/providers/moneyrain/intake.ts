import { createHmac, timingSafeEqual } from "node:crypto";

type RecordResult = "pending" | "duplicate" | "conflict" | "cap" | "invalid" | "not_allowed" | "disabled";
type IntakeOptions = {
  secret: string;
  publisherId: number;
  site: string;
  record: (viewId: string, user: string, amountUnits: string) => Promise<RecordResult>;
};

/** Private QA adapter. Not exposed as an app route and never calls the money ledger. */
export async function receiveMoneyRainQa(raw: Uint8Array, signature: string | null, opts: IntakeOptions) {
  if (opts.secret.length < 32 || opts.site !== "freearn-qa") return { status: 503, outcome: "disabled" };
  if (raw.byteLength > 8192) return { status: 413, outcome: "oversize" };
  const signed = /^sha256=([a-f0-9]{64})(?![\s\S])/i.exec(signature ?? "");
  if (!signed || !timingSafeEqual(
    Buffer.from(signed[1], "hex"),
    createHmac("sha256", opts.secret).update(raw).digest(),
  )) return { status: 403, outcome: "unauthenticated" };

  let data;
  try { data = JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(raw)); }
  catch { return {status:400,outcome:"invalid"}; }
  if (!data || data.publisher_id !== opts.publisherId || data.site !== opts.site ||
      data.event !== "reward.completed" || data.status !== "completed" ||
      data.ad_type !== "hourly" || !Number.isSafeInteger(data.view_id) || data.view_id <= 0 ||
      typeof data.external_uid !== "string" ||
      !/^qa-(alfa|beta|gama)(?![\s\S])/.test(data.external_uid) ||
      typeof data.reward_usdt !== "string") return {status:422,outcome:"outside_test_scope"};
  const match = /^0\.(\d{1,8})(?![\s\S])/.exec(data.reward_usdt);
  if (!match) return {status:422,outcome:"outside_test_scope"};
  const units = BigInt(match[1].padEnd(8,"0"));
  if (units <= BigInt(0)) return {status:422,outcome:"outside_test_scope"};

  try {
    const outcome = await opts.record(String(data.view_id), data.external_uid, String(units));
    if (outcome === "pending" || outcome === "duplicate") return {status:200,outcome};
    if (outcome === "conflict") return {status:409,outcome};
    if (outcome === "cap" || outcome === "invalid" || outcome === "not_allowed") return {status:422,outcome};
    return {status:503,outcome:"disabled"};
  } catch {
    return {status:503,outcome:"unavailable"};
  }
}
