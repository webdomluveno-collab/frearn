/**
 * Temporary Offerwall.GG QA relay. No database or production credentials are
 * available to this file: only the pinned QA Edge Function may receive input.
 * The QA service verifies the provider signature and authenticates conversions
 * before writing. Retire this route once the publisher pilot is closed.
 */
const QA_USER = "90dddddd-1111-4444-8888-000000000002";
const QA_URL = "https://zcjucalejuuxgugwzcuw.supabase.co/functions/v1/offerwallgg-qa-callback";
const EXPIRES = Date.parse("2026-12-13T21:59:00Z");
const FIELDS = ["userId", "transactionId", "currencyAmount", "signature", "status", "test"] as const;
const reply = (status: number) => new Response(status === 200 ? "1" : "0", {
  status, headers: { "Content-Type": "text/plain", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
});

export async function GET(req: Request) {
  const request = new URL(req.url);
  if (request.hostname !== "freearn.online" || Date.now() >= EXPIRES) return reply(404);
  if (request.search.length > 1024) return reply(400);
  const fields = new URLSearchParams();
  for (const name of FIELDS) {
    const values = request.searchParams.getAll(name);
    if (values.length !== 1) return reply(400);
    fields.set(name, values[0]);
  }
  if (fields.get("userId") !== QA_USER) return reply(403);
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(fields.get("transactionId") ?? "") ||
      !/^-?(?:0|[1-9][0-9]{0,8})(?:\.[0-9]{1,4})?$/.test(fields.get("currencyAmount") ?? "") ||
      !/^[a-fA-F0-9]{64}$/.test(fields.get("signature") ?? "") ||
      !["0", "1"].includes(fields.get("test") ?? "") ||
      !["credited", "reversed"].includes(fields.get("status") ?? "")) return reply(400);
  try {
    const res = await fetch(QA_URL, { method: "POST", body: fields, cache: "no-store",
      redirect: "error", signal: AbortSignal.timeout(10500) });
    if (res.status === 200 && (await res.text()) === "1") return reply(200);
    return reply([400, 403, 404, 422].includes(res.status) ? res.status : 503);
  } catch {
    return reply(503);
  }
}
