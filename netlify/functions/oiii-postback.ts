import { inspectOiii, OIII_CALLBACK_PATH, OIII_SOURCE_IP, oiiiConfig } from "../../lib/providers/oiii/transport";

export const config = { path: "/api/providers/oiii/postback", method: "POST" };

const respond = (status: number) => new Response(status === 200 ? "ok" : status === 404 ? "Not found" : "Rejected", {
  status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
});

export default async function handle(request: Request, context: { ip: string }) {
  const url = new URL(request.url);
  if (url.pathname !== OIII_CALLBACK_PATH || request.method !== "POST") return respond(404);
  const settings = oiiiConfig(url.hostname, process.env);
  if (!settings) return respond(404);
  // Trust only Netlify's runtime context. Oiii's signature omits payout/status.
  if (context.ip !== OIII_SOURCE_IP) {
    // Do not log addresses, signatures, URLs or request fields.
    console.warn("OIII_POSTBACK_SOURCE_REJECTED", {
      sourcePresent: Boolean(context.ip),
      isMappedProviderAddress: context.ip?.toLowerCase() === `::ffff:${OIII_SOURCE_IP}`,
    });
    return respond(403);
  }
  const result = await inspectOiii(request, settings.secret);
  if (result.code === 403) console.warn("OIII_POSTBACK_SIGNATURE_REJECTED");
  if (result.code !== 200 || !result.event) return respond(result.code);
  // Standalone QA and previews can acknowledge official dashboard tests,
  // but must never persist traffic for real offers.
  if (settings.scope !== "live") return respond(400);
  try {
    // This serverless function only needs PostgREST; don't initialize a Realtime
    // client or require a WebSocket implementation on its Node runtime.
    const endpoint = new URL("/rest/v1/rpc/record_oiii_review", process.env.NEXT_PUBLIC_SUPABASE_URL!);
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: key,
        ...(key.startsWith("sb_secret_") ? {} : { Authorization: `Bearer ${key}` }),
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(result.event),
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      // Only status and validated error code, never the body or request.
      const error: unknown = await response.json().catch(() => null);
      const code = error && typeof error === "object" && "code" in error ? error.code : null;
      console.warn("OIII_REVIEW_STORE_REJECTED", response.status,
        typeof code === "string" && /^(?:PGRST[0-9]{3}|[0-9A-Z]{5})$/.test(code) ? code : "unknown");
      return respond(503);
    }
    const data: unknown = await response.json();
    if (typeof data !== "string") {
      console.warn("OIII_REVIEW_STORE_BAD_RESPONSE");
      return respond(503);
    }
    if (["pending", "duplicate", "reversed", "reversal_pending"].includes(data)) return respond(200);
    return respond(data === "conflict" ? 409 : 422);
  } catch {
    console.warn("OIII_REVIEW_STORE_UNAVAILABLE");
    return respond(503);
  }
}
