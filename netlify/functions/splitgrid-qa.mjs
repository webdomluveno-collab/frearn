import { createHash, timingSafeEqual } from "node:crypto";

// Standalone Netlify QA receiver. Never import a database, wallet or ledger here.
const qaHost = /^deploy-preview-[0-9]+--freearnofficial\.netlify\.app$/;
const qaSub = "sg_qa_freearn_preview_2026";
const expectedFields = ["subId", "transId", "reward", "status", "signature"];
const reply = (status, body) => new Response(body, {
  status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow" },
});

async function boundedBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2048) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    return Buffer.concat(chunks).toString("utf8");
  } finally { reader.releaseLock(); }
}

export default async function handle(request) {
  const url = new URL(request.url);
  const secret = process.env.SPLITGRID_QA_SECRET;
  if (!qaHost.test(url.hostname)) return reply(404, "Not found");
  // The actual dashboard tester uses GET, despite the separate live POST guide.
  if (request.method !== "GET" && request.method !== "POST") return reply(405, "QA only: GET or POST required");
  if (!secret) return reply(503, "QA not configured");
  let fields;
  if (request.method === "GET") {
    if (url.search.length > 2048) return reply(413, "Request too large");
    fields = url.searchParams;
  } else {
    if (url.search) return reply(400, "QA only: one field source required");
    if (!/^application\/x-www-form-urlencoded(?:\s*;|$)/i.test(request.headers.get("content-type") ?? "")) {
      return reply(415, "QA only: form body required");
    }
    const body = await boundedBody(request);
    if (body === null) return reply(413, "Request too large");
    fields = new URLSearchParams(body);
  }
  if (expectedFields.some((field) => fields.getAll(field).length !== 1)) return reply(400, "Invalid QA fields");
  const [sub, tx, amount, status, signature] = expectedFields.map((field) => fields.get(field));
  // Explain only structural mismatches. Do not expose values, secret or payload.
  if (sub !== qaSub) return reply(403, "QA rejected: synthetic identifier");
  // The tester input is USD; SplitGrid documents reward as virtual currency.
  // Limit acceptance to the $0.50 fixture in gross or configured member-share
  // units (100 points per USD, 70% member share). This is not a live conversion.
  const unitKind = /^0\.50{0,7}$/.test(amount) ? "gross-usd"
    : /^0\.350{0,6}$/.test(amount) ? "member-usd"
    : /^50(?:\.0{1,8})?$/.test(amount) ? "gross-points"
    : /^35(?:\.0{1,8})?$/.test(amount) ? "member-points"
    : null;
  if (!unitKind) return reply(403, "QA rejected: fixture amount");
  if (status !== "1") return reply(403, "QA rejected: fixture status");
  if (!/^[A-Za-z0-9_-]{1,96}$/.test(tx)) return reply(403, "QA rejected: transaction format");
  const isLegacy = /^[a-fA-F0-9]{32}$/.test(signature);
  const isCurrent = /^[a-fA-F0-9]{64}$/.test(signature);
  if (!isLegacy && !isCurrent) return reply(403, "QA rejected: signature format");
  let digest;
  if (isLegacy) {
    // The documented dashboard tester uses legacy MD5 on this no-write path only.
    digest = createHash("md5").update(sub + tx + amount + secret).digest();
  } else {
    // SplitGrid's documented newer digest includes all fields except signature.
    const allKeys = [...fields.keys()];
    if (new Set(allKeys).size !== allKeys.length) return reply(400, "Invalid QA fields");
    const values = allKeys.filter((name) => name !== "signature").sort().map((name) => fields.get(name));
    digest = createHash("sha256").update(values.join(secret)).digest();
  }
  if (!timingSafeEqual(digest, Buffer.from(signature, "hex"))) return reply(403, "QA rejected: signature did not match");
  console.info("SplitGrid QA accepted", { method: request.method, unitKind, signer: isLegacy ? "md5-test" : "sha256" });
  // Retried test events are side-effect-free, even across CDN instances.
  return reply(200, "OK");
}
