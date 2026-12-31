import { getSessionUser, getSupabaseAdmin } from "@/lib/auth/server";
import { ageEligibility } from "@/lib/auth/age-server";
import { oiiiConfig, oiiiUuid, oiiiWallUrl } from "@/lib/providers/oiii/transport";

import { oiiiLimitedAccessReady } from "@/lib/providers/oiii/server";

export const dynamic = "force-dynamic";
const origin = "https://freearn.online";
const headers = {
  "cache-control": "private, no-store",
  "referrer-policy": "no-referrer",
  "x-content-type-options": "nosniff",
  "content-security-policy": "default-src 'none'; form-action 'self'; frame-ancestors 'none'; frame-src https://oiii.si; base-uri 'none'",
  "x-robots-tag": "noindex, nofollow",
};

function pilotHeaders(req: Request) {
  return new URL(req.url).searchParams.get("embed") === "1"
    ? { ...headers, "content-security-policy": headers["content-security-policy"].replace("frame-ancestors 'none'", "frame-ancestors 'self'") }
    : headers;
}

const unavailable = () => new Response("Not found", { status: 404, headers });

// Keep the response identical for all denied callers; log only an internal reason code.
const denied = (reason: "host" | "invitation" | "review-disabled" | "pilot-disabled" |
  "provider-config" | "no-session" | "wrong-account" | "age-ineligible") => {
  console.info("OIII_PILOT_DENIED", reason);
  return null;
};

async function pilot(req: Request) {
  const url = new URL(req.url);
  const invited = process.env.OIII_PILOT_USER_ID ?? "";
  if (url.origin !== origin) return denied("host");
  const limited = oiiiLimitedAccessReady(url.hostname);
  const individual = process.env.OIII_PILOT_READY === "true" && oiiiUuid.test(invited);
  if (!limited && !individual) return denied("pilot-disabled");
  if (process.env.OIII_REVIEW_ENABLED !== "true") return denied("review-disabled");
  const settings = oiiiConfig(url.hostname, process.env);
  if (!settings || settings.scope !== "live") return denied("provider-config");
  const user = await getSessionUser();
  if (!user) return denied("no-session");
  if (await ageEligibility(user) !== "allowed") return denied("age-ineligible");
  if (individual && user.id === invited) return { user, settings, limited: false };
  if (!limited) return denied("wrong-account");
  return { user, settings, limited: true };
}

// The same-origin referrer policy preserves Origin for the consent form POST.
// A no-referrer policy would serialize Origin as null for this navigation.
export async function GET(req: Request) {
  const allowed = await pilot(req);
  if (!allowed) return unavailable();
  return new Response(`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Freearn | Oiii Surveys</title>
<main><h1>Oiii Surveys</h1>
<p>Taking part is optional. Open Oiii to choose one survey you genuinely qualify for. Do not select offers that ask you to pay.</p>
<p>Rewards are reviewed manually and won't show in your balance right away.${allowed.limited ? " Access is currently limited to the first five members who join." : ""}</p>
<form method="post"><button type="submit">Continue to Oiii</button></form>
</main></html>`, { headers: { ...pilotHeaders(req), "referrer-policy": "same-origin", "content-type": "text/html; charset=utf-8" } });
}

export async function POST(req: Request) {
  if (req.headers.get("origin") !== origin) return unavailable();
  const allowed = await pilot(req);
  if (!allowed) return unavailable();
  try {
    const rpc = allowed.limited ? "enroll_oiii_limited_access" : "ensure_oiii_identity";
    const { data, error } = await getSupabaseAdmin().rpc(rpc, { p_user_id: allowed.user.id });
    if (allowed.limited && !error && data === null)
      return new Response("Oiii access is limited right now. Verify your email before joining. If all places are taken, you can still find surveys on CPX.", { status: 409, headers: pilotHeaders(req) });
    if (error || typeof data !== "string" || !oiiiUuid.test(data)) throw new Error("Identity unavailable");
    // The provider origin and path segments are validated; escape for HTML attributes.
    const wall = oiiiWallUrl(allowed.settings.apiKey, data).replace(/[&"<>]/g, (c) =>
      ({ "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;" })[c] ?? "");
    return new Response(`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Freearn | Oiii Surveys</title>
<main><h1>Oiii surveys</h1>
<p>If a survey does not open here, <a href="${wall}" target="_blank" rel="noopener noreferrer">open Oiii in a new tab</a>.</p>
<iframe title="Oiii survey list" src="${wall}" width="100%" height="800" referrerpolicy="no-referrer"
  sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"></iframe>
</main></html>`, { headers: { ...pilotHeaders(req), "content-type": "text/html; charset=utf-8" } });
  } catch {
    return new Response("Oiii is temporarily unavailable.", { status: 503, headers });
  }
}
