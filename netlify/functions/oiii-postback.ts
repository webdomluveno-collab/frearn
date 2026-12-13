import { createClient } from "@supabase/supabase-js";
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
    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await db.rpc("record_oiii_review", result.event);
    if (error || typeof data !== "string") return respond(503);
    if (["pending", "duplicate", "reversed", "reversal_pending"].includes(data)) return respond(200);
    return respond(data === "conflict" ? 409 : 422);
  } catch { return respond(503); }
}
