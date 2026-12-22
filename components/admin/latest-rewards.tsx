"use client";
import { useState } from "react";
import type { RecentRewards, RewardRow } from "@/lib/admin/latest-rewards";
const time = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Prague", year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", timeZoneName: "shortOffset" });
function providerName(provider: string) {
  return ({ cpx: "CPX", timewall: "TimeWall", oiii: "Oiii", offerwallgg: "Offerwall.GG", moneyrain: "MoneyRain", adgem: "AdGem", unattributed: "Unattributed" } as Record<string, string>)[provider] ?? provider;
}
function amount(value: string | null, currency: RewardRow["currency"]) {
  if (value === null) return "—";
  const prefix = value.startsWith("≈") ? "≈" : "";
  const number = prefix ? value.slice(1) : value;
  return prefix + (currency === "USD" ? "$" + number : number + " USDT");
}
export function LatestRewards({ result }: { result: RecentRewards }) {
  const [filter, setFilter] = useState("all");
  const rows = result.status === "ready" ? result.rows : [];
  const providers = [...new Set(rows.map(r => r.provider))].sort();
  const visible = filter === "all" ? rows : rows.filter(r => r.provider === filter);
  return <section id="latest-rewards" aria-labelledby="latest-rewards-title" className="min-w-0 space-y-3 rounded-2xl border p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">All providers</p><h2 id="latest-rewards-title" className="text-xl font-semibold">Latest rewards</h2></div>
      <label className="flex items-center gap-2 text-sm">Provider <select value={filter} onChange={event => setFilter(event.target.value)} className="min-h-[44px] rounded-lg border bg-background px-3 text-foreground"><option value="all">All providers</option>{providers.map(p => <option key={p} value={p}>{providerName(p)}</option>)}</select></label>
    </div>
    <p id="latest-rewards-description" className="text-sm text-muted-foreground">Last 500 confirmed provider rewards, newest first. Times are local to Prague (GMT offset shown). Includes bonuses and fractional rewards, not just completed surveys. Amounts are recorded earnings before later reversals, not cash received.</p>
    {result.status === "ready" && result.unavailable.length > 0 && <p role="status" className="text-sm text-muted-foreground">Detailed history temporarily unavailable for {result.unavailable.map(providerName).join(", ")}; whole-cent credits are shown instead.</p>}
    {result.status === "unavailable" ? <p role="status">Latest rewards: Not available. Refresh to retry.</p> : visible.length === 0 ? <p className="text-sm text-muted-foreground">No confirmed rewards in this view.</p> : <>
      <p className="text-xs text-muted-foreground">{visible.length} of {rows.length} rewards</p>
      <div className="max-h-[36rem] overflow-auto rounded-xl border" role="region" aria-label="Latest rewards table" tabIndex={0}>
        <table className="w-full min-w-[690px] text-left text-sm" aria-describedby="latest-rewards-description">
          <thead className="sticky top-0 bg-background"><tr>{["Recorded at", "Provider", "Type", "Publisher revenue", "Member reward"].map(label => <th key={label} scope="col" className="border-b px-3 py-3">{label}</th>)}</tr></thead>
          <tbody>{visible.map(row => <tr key={row.id} className="border-b last:border-b-0">
            <td className="whitespace-nowrap px-3 py-2"><time dateTime={row.recordedAt}>{time.format(new Date(row.recordedAt))}</time></td>
            <td className="whitespace-nowrap px-3 py-2 font-semibold">{providerName(row.provider)}</td><td className="px-3 py-2">{row.kind}</td>
            <td className="whitespace-nowrap px-3 py-2 tabular-nums">{amount(row.gross, row.currency)}</td><td className="whitespace-nowrap px-3 py-2 tabular-nums">{amount(row.member, row.currency)}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </>}
  </section>;
}
