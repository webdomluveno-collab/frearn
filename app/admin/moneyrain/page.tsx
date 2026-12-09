import { ThemeControl } from "@/components/theme-controls";
import Link from "next/link";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSessionUser,getSupabaseAdmin,isAdminEmail } from "@/lib/auth/server";
import { canReleaseMoneyRain,formatMoneyRainShare,moneyRainReviewReady } from "@/lib/providers/moneyrain/server";
import { reviewMoneyRain } from "./actions";

export const metadata: Metadata = {robots:{index:false,follow:false},title:"MoneyRain reviews | Freearn"};
export const dynamic="force-dynamic";
const messages: Record<string,string> = {
  approved:"Reward checked and approved. Only complete cents enter the Freearn balance.",
  rejected:"Reward rejected.",already_reviewed:"This reward was already reviewed.",
  unavailable:"Review could not be completed. Refresh and check its status before trying again.",
  unknown_user:"The linked Freearn account is no longer available.",
  not_found:"Reward not found.",invalid:"Invalid review request.",
  not_reconciled:"Confirm the received payout before approving.",
};
export default async function MoneyRainAdmin({searchParams}:{searchParams?:Promise<{result?:string}>}) {
  const user=await getSessionUser();
  if (!user || !isAdminEmail(user.email) || !moneyRainReviewReady((await headers()).get("host"))) notFound();
  const release=canReleaseMoneyRain((await headers()).get("host"));
  const {data,error}=await getSupabaseAdmin().from("moneyrain_reward_reviews")
    .select("view_id,ad_type,gross_units,state,received_at,moneyrain_identities(user_id)")
    .eq("state","pending").order("received_at",{ascending:true}).limit(75);
  const query=await searchParams;
  const message=query?.result && Object.hasOwn(messages,query.result) ? messages[query.result] : null;
  return <main className="container admin-workspace moneyrain-workspace space-y-6 p-6">
    <nav className="operations-heading" aria-label="Admin navigation"><Link href="/admin" className="text-link">← Admin workspace</Link><ThemeControl /></nav>
    <h1 className="text-2xl font-bold">MoneyRain rewards</h1>
    <p>Match each view ID and its publisher amount to MoneyRain. Approve only after reconciling the received publisher payment; this confirms a balance credit, not a withdrawal.</p>
    {!release && <p>Approval is disabled. Pending rewards cannot be moved into a Freearn balance.</p>}
    {message && <p role="status">{message}</p>}
    {error ? <p role="alert">MoneyRain review data is temporarily unavailable.</p> : !data?.length ? <p>No rewards awaiting review.</p> :
    <ul className="space-y-4">{data.map((row)=>{
      const owners=row.moneyrain_identities as unknown as {user_id:string|null}|null;
      const gross=BigInt(row.gross_units);
      return <li className="space-y-2 rounded-xl border p-4" key={row.view_id}>
        <p><strong>View {row.view_id}</strong> · {row.ad_type} · {new Date(row.received_at).toISOString()}</p>
        <p>Freearn account: {owners?.user_id ?? "No linked account"}</p>
        <p>Gross: {formatMoneyRainShare(gross*BigInt(2))} USDT · User: {formatMoneyRainShare(gross)} USDT</p>
        <div className="flex flex-wrap gap-4">
          {release && owners?.user_id && <form action={reviewMoneyRain} className="space-x-2">
            <input type="hidden" name="viewId" value={row.view_id}/><input type="hidden" name="decision" value="approved"/>
            <label><input type="checkbox" name="reconciled" value="yes" required/> Payout reconciled</label>
            <button type="submit" className="rounded border px-3 py-2">Approve reward</button>
          </form>}
          <form action={reviewMoneyRain}>
            <input type="hidden" name="viewId" value={row.view_id}/><input type="hidden" name="decision" value="rejected"/>
            <button type="submit" className="rounded border px-3 py-2">Reject reward</button>
          </form>
        </div>
      </li>;
    })}</ul>}
  </main>;
}
