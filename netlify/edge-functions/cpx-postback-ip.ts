// CPX server-to-server authentication. Netlify context.ip is the trusted
// connection address. Never accept X-Forwarded-For or other client headers
// as evidence of source. Origin additionally requires a short-lived HMAC
// bound to the exact callback, so direct/re-written origin routes fail closed.
const IPV4 = "157.90.97.92";
const IPV6 = "2a01:4f8:d0a:30ff::2";
const IPV4_MAPPED = "::ffff:9d5a:615c";
export const CPX_PROOF_HEADER = "x-freearn-cpx-source-proof";
const MAX_AGE_MS = 120_000;
const encoder = new TextEncoder();
const scope = "freearn:cpx:source:v1";
const canonicalPath = "/api/providers/cpx/postback";

export function normalizeCpxAddress(ip: string | undefined): string | null {
  if (ip === IPV4) return IPV4;
  if (!ip || !ip.includes(":") || !/^[0-9a-f:.]+$/i.test(ip)) return null;
  try {
    const normalized = new URL(`http://[${ip}]/`).hostname.slice(1, -1);
    if (normalized === IPV6) return IPV6;
    if (normalized === IPV4_MAPPED) return IPV4;
  } catch {
    // Invalid address.
  }
  return null;
}

function proofPayload(request: Request, ip: string, timestamp: string): Uint8Array<ArrayBuffer> {
  const url = new URL(request.url);
  // Query parsing is identical to the existing Next route. Bind every
  // parameter (including order/duplicates), not just trans_id.
  return encoder.encode(JSON.stringify([scope, canonicalPath, request.method, url.searchParams.toString(), ip, timestamp]));
}

async function proofKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

function hex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2, "0")).join("");
}

export async function makeCpxSourceProof(request: Request, source: string, secret: string, now = Date.now()): Promise<string> {
  const timestamp = String(now);
  const mac = await crypto.subtle.sign("HMAC", await proofKey(secret), proofPayload(request, source, timestamp));
  return `${timestamp};${source};${hex(mac)}`;
}

// Only the origin calls this; it accepts neither raw IP headers nor unsigned
// assertions. The proof key is an internal server secret, not the CPX secret.
// The existing CPX signature is still mandatory and verified independently.
export async function verifyCpxSourceProof(request: Request, secret: string | undefined, now = Date.now()): Promise<string | null> {
  if (!secret) return null;
  const proof = request.headers.get(CPX_PROOF_HEADER);
  if (!proof) return null;
  const parts = proof.split(";");
  if (parts.length !== 3) return null;
  const [timestamp, ip, mac] = parts;
  if (!/^\d{13}$/.test(timestamp) || Math.abs(now - Number(timestamp)) > MAX_AGE_MS) return null;
  if (normalizeCpxAddress(ip) !== ip || !/^[a-f0-9]{64}$/.test(mac)) return null;
  try {
    const bytes = Uint8Array.from(mac.match(/../g)!, pair => Number.parseInt(pair, 16));
    const valid = await crypto.subtle.verify("HMAC", await proofKey(secret), bytes, proofPayload(request, ip, timestamp));
    return valid ? ip : null;
  } catch {
    return null;
  }
}

type CpxEdgeContext = { ip?: string; next(request: Request): Promise<Response> };
const reject = (status: number) => new Response("0", {
  status, headers: { "content-type": "text/plain", "cache-control": "no-store" },
});

export async function gateCpxPostback(request: Request, context: CpxEdgeContext, secret: string | undefined): Promise<Response> {
  const source = normalizeCpxAddress(context.ip);
  if (!source) return reject(403);
  if (request.method !== "GET") return reject(405);
  if (!secret) return reject(503);
  try {
    const headers = new Headers(request.headers);
    // Always replace any client-supplied value.
    headers.set(CPX_PROOF_HEADER, await makeCpxSourceProof(request, source, secret));
    headers.set("cache-control", "no-store");
    return await context.next(new Request(request, { headers }));
  } catch {
    return reject(503);
  }
}

// Netlify Functions-scope site variables are available via Netlify.env at the
// edge. Do not copy secret values into the build or repository.
export default async function protectCpxPostback(request: Request, context: CpxEdgeContext): Promise<Response> {
  const env = (globalThis as typeof globalThis & { Netlify?: { env: { get(key: string): string | undefined } } }).Netlify?.env;
  // An optional dedicated proof key is preferred. The existing private
  // service-role key is already available in Functions scope and is never
  // shared with CPX. HMAC is domain separated and the key is never forwarded.
  const secret = env?.get("CPX_EDGE_PROOF_SECRET")?.trim() || env?.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();
  return gateCpxPostback(request, context, secret);
}

export const config = {
  pattern: "^/api/providers/cpx/postback/?$",
  onError: "fail",
} as const;
