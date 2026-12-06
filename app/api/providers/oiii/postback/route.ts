import { getOiiiPreviewConfig, inspectOiiiTestPostback } from "@/lib/providers/oiii/preview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" };
  const config = getOiiiPreviewConfig(request.headers.get("host"));
  if (!config) return new Response("Not found", { status: 404, headers });
  // Transport test only. The provider does not sign all financial fields.
  // Never import a database, ledger, reward processor or telemetry here.
  const status = await inspectOiiiTestPostback(request, config.secret);
  return new Response(status === 200 ? "ok" : "Rejected", { status, headers });
}
