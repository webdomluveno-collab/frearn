import { oiiiReviewReady } from "@/lib/providers/oiii/server";
import { ThemeControl } from "@/components/theme-controls";
import { headers } from "next/headers";
import { moneyRainReviewReady } from "@/lib/providers/moneyrain/server";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { centsToUsd } from "@/lib/money";
import { getSessionUser, isAdminEmail, isSupabaseConfigured } from "@/lib/auth/server";
import { getCpxAdminStats } from "@/lib/db/cpx-store";
import { listPendingWithdrawals } from "@/lib/db/withdrawals";
import { getLatestRewards } from "@/lib/admin/latest-rewards";
import { LatestRewards } from "@/components/admin/latest-rewards";
import { AdminWithdrawalActions } from "@/components/admin-withdrawals";

// Internal operator tooling: never index.
export const metadata: Metadata = { robots: { index: false, follow: false } };

// Authenticated screens must be evaluated per request, including builds without local credentials.
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  // Defense in depth: middleware already 404s non-admins; re-check here.
  const user = await getSessionUser();
  if (!isAdminEmail(user?.email)) notFound();

  const latestRewards = await getLatestRewards();
  const stats = isSupabaseConfigured() && process.env.SUPABASE_SERVICE_ROLE_KEY
    ? await getCpxAdminStats()
    : null;
  const pendingWithdrawals =
    isSupabaseConfigured() && process.env.SUPABASE_SERVICE_ROLE_KEY
      ? await listPendingWithdrawals().catch(() => [])
      : [];

  const cards: Array<[string, string]> = stats
    ? [
        ["CPX events received", String(stats.totalEvents)],
        ["Processed", String(stats.processed)],
        ["Duplicates ignored", String(stats.duplicates)],
        ["Rejected / invalid", String(stats.rejected)],
        ["Orphan reversals", String(stats.orphans)],
      ]
    : [
        ["CPX events received", "—"], ["Processed", "—"], ["Duplicates ignored", "—"],
        ["Rejected / invalid", "—"], ["Orphan reversals", "—"],
      ];

  return (
    <div className="container admin-workspace space-y-6 py-10">
      <div className="operations-heading"><div><span className="eyebrow">FREEARN / OPERATIONS</span><h1>Admin workspace</h1><p className="muted">A clear view of activity. A considered approach to every request.</p></div><ThemeControl /></div>
      <Link href="/admin/control-center" className="inline-flex min-h-[44px] items-center rounded-full bg-[#d9f1e9] px-6 py-3 font-semibold text-[#08675f]">Open Control Center →</Link>
      <Link href="/admin/users-and-earnings" className="inline-flex min-h-[44px] items-center rounded-full border px-6 py-3 font-semibold">Users &amp; earnings →</Link>
      {oiiiReviewReady((await headers()).get("host")) && <Link href="/admin/oiii" className="inline-flex min-h-[44px] items-center rounded-full border px-6 py-3 font-semibold">Oiii survey reviews →</Link>}
      {moneyRainReviewReady((await headers()).get("host")) && process.env.MONEYRAIN_REVIEW_QUEUE_ENABLED === "true" && <Link href="/admin/moneyrain" className="inline-flex min-h-[44px] items-center rounded-full border px-6 py-3 font-semibold">MoneyRain reviews →</Link>}
      <LatestRewards result={latestRewards} />
      <p className="text-sm text-muted-foreground">
        {stats ? "Latest 500 CPX audit events, not lifetime financial totals. Use Control Center for credit-backed financial reporting." : "Database is not configured — showing placeholders, not metrics."}
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(([k, v]) => (
          <Card key={k}><CardHeader><CardTitle className="text-sm font-medium text-muted-foreground">{k}</CardTitle></CardHeader>
          <CardContent><p className="text-2xl font-bold">{v}</p></CardContent></Card>
        ))}
      </div>
      <section>
        <h2 className="font-semibold">Pending withdrawals (manual review)</h2>
        <AdminWithdrawalActions rows={pendingWithdrawals} />
      </section>
      <section>
        <h2 className="font-semibold">Recent CPX events</h2>
        {!stats || stats.recent.length === 0 ? (
          <p className="mt-3 rounded-2xl border p-6 text-sm text-muted-foreground">No provider events received yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-2xl border">
            <table className="w-full min-w-[720px] text-sm">
              <thead><tr className="bg-muted/50 text-left text-xs text-muted-foreground">
                <th className="p-3">Received</th><th className="p-3">Transaction</th><th className="p-3">Type</th>
                <th className="p-3">Status</th><th className="p-3 text-right">Revenue</th><th className="p-3 text-right">Reward</th>
              </tr></thead>
              <tbody>
                {stats.recent.map((r, i) => (
                  <tr key={`${r.received_at}-${i}`} className="border-t">
                    <td className="p-3">{new Date(r.received_at as string).toLocaleString("en-US")}</td>
                    <td className="p-3 font-mono text-xs">{String(r.external_event_id ?? "").slice(0, 12)}…</td>
                    <td className="p-3">{r.event_type as string}</td>
                    <td className="p-3 font-mono text-xs">{r.processing_status as string}</td>
                    <td className="p-3 text-right">{centsToUsd(Number(r.publisher_revenue_cents) || 0)}</td>
                    <td className="p-3 text-right">{centsToUsd(Number(r.user_reward_cents) || 0)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground">Transaction ids are truncated in this view; full ids live in the database (service-role only).</p>
      </section>
    </div>
  );
}
