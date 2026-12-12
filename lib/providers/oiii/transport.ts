import { createHash, timingSafeEqual } from "node:crypto";

export const OIII_CALLBACK_PATH = "/api/providers/oiii/postback";
export const OIII_SOURCE_IP = "195.206.228.92";
export const oiiiTransactionId = /^[a-zA-Z0-9_.:-]{1,64}$/;
export const oiiiUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const decimal = /^\d{1,8}(?:\.\d{1,8})?$/;
const maxBytes = 16_384;
const keys = ["subId", "transId", "reward", "payout", "offer_type", "status", "debug", "signature"] as const;
type Env = Record<string, string | undefined>;

export function oiiiScope(host: string, env: Env) {
  let dbHost: string;
  try {
    const db = new URL(env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    if (db.protocol !== "https:" || db.port || db.username || db.password || db.pathname !== "/" || db.search || db.hash) return null;
    dbHost = db.hostname;
  } catch { return null; }
  if (host === "freearn.online" && dbHost === "trdawtkflhcuyfrdgywy.supabase.co") return "live";
  if (host === env.OIII_QA_HOST && (host === "freearn-oiii-qa.netlify.app" ||
      /^deploy-preview-[1-9]\d*--freearnofficial\.netlify\.app$/.test(host)) &&
      dbHost === "zcjucalejuuxgugwzcuw.supabase.co") return "qa";
  return null;
}

export function oiiiConfig(host: string, env: Env) {
  const scope = oiiiScope(host, env);
  const apiKey = env.OIII_WALL_KEY;
  const secret = env.OIII_POSTBACK_SECRET;
  if (!scope || env.OIII_POSTBACK_ENABLED !== "true" || !apiKey || !/^[a-zA-Z0-9_-]{1,32}$/.test(apiKey) ||
      !secret || secret.length < 16 || secret.trim() !== secret || secret === apiKey || !env.SUPABASE_SERVICE_ROLE_KEY) return null;
  return { scope, apiKey, secret };
}

export function oiiiWallUrl(apiKey: string, uid: string) {
  const url = new URL(`/offerwall/${apiKey}/${uid}`, "https://oiii.si");
  url.searchParams.set("tab", "surveys");
  return url.href;
}

export function oiiiUnits(value: string) {
  if (!decimal.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const units = BigInt(whole + fraction.padEnd(8, "0"));
  return units > BigInt(0) && units <= BigInt(100_000_000_000) ? units.toString() : null;
}

export function oiiiUsd(units: string | number, share = false) {
  const scaled = BigInt(units) * BigInt(share ? 5 : 10);
  const s = scaled.toString().padStart(10, "0");
  return s.slice(0, -9) + "." + s.slice(-9);
}

async function readForm(req: Request) {
  if (!req.body) return new URLSearchParams();
  if (req.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/x-www-form-urlencoded") return null;
  const reader = req.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0, raw = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return new URLSearchParams(raw + decoder.decode());
      size += value.byteLength;
      if (size > maxBytes) { void reader.cancel().catch(() => undefined); return null; }
      raw += decoder.decode(value, { stream: true });
    }
  } catch { return null; } finally { reader.releaseLock(); }
}

export async function inspectOiii(req: Request, secret: string) {
  const url = new URL(req.url);
  if (url.search.length > maxBytes) return { code: 400 } as const;
  const body = await readForm(req);
  if (!body) return { code: 400 } as const;
  const v = {} as Record<(typeof keys)[number], string>;
  for (const key of keys) {
    const a = url.searchParams.getAll(key), b = body.getAll(key);
    if (a.length > 1 || b.length > 1 || (a.length && b.length && a[0] !== b[0])) return { code: 400 } as const;
    v[key] = a[0] ?? b[0] ?? "";
  }
  if (!oiiiTransactionId.test(v.transId) || !decimal.test(v.reward) ||
      !["0", "1"].includes(v.debug) || !["1", "2"].includes(v.status) ||
      !(oiiiUuid.test(v.subId) || (v.debug === "1" && /^preview_[0-9a-f]{40}$/.test(v.subId)))) return { code: 400 } as const;
  if (!/^[0-9a-f]{32}$/i.test(v.signature) ||
      !timingSafeEqual(createHash("md5").update(v.subId + v.transId + v.reward + secret).digest(), Buffer.from(v.signature, "hex"))) return { code: 403 } as const;
  if (v.debug === "1") return { code: 200, event: null } as const;
  const payout = oiiiUnits(v.payout);
  if (v.offer_type !== "survey" || !payout) return { code: 400 } as const;
  return { code: 200, event: { p_trans_id: v.transId, p_external_uid: v.subId, p_gross_units: payout, p_reversed: v.status === "2" } } as const;
}
