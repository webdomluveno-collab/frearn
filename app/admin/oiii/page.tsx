import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getSessionUser, getSupabaseAdmin, isAdminEmail } from "@/lib/auth/server";
import { oiiiReviewReady, oiiiReleaseEnabled, oiiiPilotReleaseTarget } from "@/lib/providers/oiii/server";
import { oiiiUsd } from "@/lib/providers/oiii/transport";
import { resolveOiii } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Oiii reviews | Freearn", robots: { index: false, follow: false } };
const messages: Record<string, string> = {
  approved: "Verified reward approved. Only complete cents enter the Freearn balance.",
  rejected: "Reward rejected.",
  reversed: "Verified reversal applied.",
  already_reviewed: "This transaction was already reviewed.",
  unavailable: "Could not update the review. Refresh and check its status before trying again.",
  unknown_user: "The linked Freearn account is no longer available.",
  not_found: "Transaction not found.",
  invalid: "Invalid review request.",
  not_reconciled: "Enter the verified Oiii amount and confirm reconciliation.",
  amount_mismatch: "The entered publisher amount does not match the callback. Keep this on hold.",
  resolve_reversal_first: "This account has a reversal to reconcile first.",
};
export default async function OiiiAdmin({ searchParams }: { searchParams?: Promise<{ result?: string | string[] }> }) {
  const host = (await headers()).get("host");
  const user = await getSessionUser();
  if (!user || !isAdminEmail(user.email) || !oiiiReviewReady(host)) notFound();
  const release = oiiiReleaseEnabled(host);
  const pilot = oiiiPilotReleaseTarget(host);
  const db = getSupabaseAdmin();
  const pilotIdentity = pilot ? await db.from("oiii_identities")
    .select("external_uid").eq("user_id", pilot.userId).maybeSingle() : null;
  const pilotUid = !pilotIdentity?.error ? pilotIdentity?.data?.external_uid : null;
  const seats = await db.from("oiii_limited_access").select("external_uid").limit(5);
  const joined = new Set(seats.error ? [] : seats.data.map(row => row.external_uid));
  const { data, error } = await db.from("oiii_reviews")
    .select("trans_id,external_uid,gross_units,state,received_at")
    .in("state", ["pending", "reversal_pending"]).order("state", { ascending: false }).order("received_at").limit(75);
  const result = (await searchParams)?.result;
  const message = typeof result === "string" && Object.hasOwn(messages, result) ? messages[result] : null;
  return <main className="container space-y-6 p-6">
    <h1 className="text-2xl font-bold">Oiii survey reviews</h1>
    <p>Compare the transaction ID, user token, status and publisher amount with Oiii’s report. Approve only once the publisher payment is reconciled. This changes a Freearn balance, not a withdrawal.</p>
    {!release && <p>{pilotUid || joined.size ? "Only individually reconciled rewards from enabled accounts can be approved." : "Balance updates are disabled."}</p>}
    {message && <p role="status">{message}</p>}
    {error ? <p role="alert">Oiii reviews are temporarily unavailable.</p> : !data?.length ? <p>No rewards awaiting review.</p> :
      <ul className="space-y-4">{data.map((row) => {
        const reversal = row.state === "reversal_pending";
        return <li className="space-y-2 rounded-xl border p-4" key={row.trans_id}>
          <p><strong>{row.trans_id}</strong> · {reversal ? "Reversal to reconcile" : "Reward to reconcile"} · {new Date(row.received_at).toISOString()}</p>
          <p>Oiii user token: {row.external_uid}</p>
          <p>Reported publisher amount: ${oiiiUsd(row.gross_units)} · User share: ${oiiiUsd(row.gross_units, true)}</p>
          {(release || joined.has(row.external_uid) || (!reversal && pilot?.amounts.get(row.trans_id) === String(row.gross_units) && pilotUid === row.external_uid)) && <form action={resolveOiii} className="flex flex-wrap gap-3">
            <input type="hidden" name="transaction" value={row.trans_id} />
            <input type="hidden" name="decision" value={reversal ? "reverse" : "approve"} />
            <label>Verified publisher USD <input name="amount" required inputMode="decimal" className="border p-2" /></label>
            <label><input type="checkbox" name="verified" value="yes" required /> Matched the Oiii report</label>
            <button type="submit" className="rounded border px-3 py-2">{reversal ? "Apply verified reversal" : "Approve reward"}</button>
          </form>}
          {!reversal && <form action={resolveOiii}>
            <input type="hidden" name="transaction" value={row.trans_id} />
            <input type="hidden" name="decision" value="reject" />
            <button type="submit" className="rounded border px-3 py-2">Reject reward</button>
          </form>}
        </li>;
      })}</ul>}
  </main>;
}
