import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { getSessionUser, isAdminEmail } from "@/lib/auth/server";
import { PILOT_EXAMPLE, PILOT_LIMITS, previewMoneyRainPilot } from "@/lib/providers/moneyrain/pilot";

export const metadata: Metadata = {
  title: "MoneyRain pilot preview | Freearn",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function MoneyRainPilotPage() {
  // Check the actual Host header, not a forwarded header. Even on that host,
  // the existing admin middleware and a server-verified administrator apply.
  const host = (headers().get("host") ?? "").toLowerCase();
  if (!/^deploy-preview-[1-9]\d*--(?:freearn|freearnofficial)\.netlify\.app$/.test(host)) notFound();
  const user = await getSessionUser();
  if (!user || !isAdminEmail(user.email)) notFound();

  const result = previewMoneyRainPilot(PILOT_EXAMPLE);
  return (
    <main className="mx-auto max-w-3xl space-y-6 p-6">
      <header className="space-y-2">
        <p className="text-sm font-bold uppercase">Admin preview · No credits</p>
        <h1 className="text-2xl font-semibold">MoneyRain pilot</h1>
        <p>Synthetic hourly rewards only. Nothing here contacts MoneyRain, updates a balance, or moves funds.</p>
        <p>{PILOT_LIMITS.users.length} test users · {PILOT_LIMITS.perUser} rewards per user · 0.006 USDT total cap</p>
      </header>
      <section aria-label="Dry-run totals" className="space-y-2">
        <h2 className="text-xl font-semibold">Exact 50/50 split</h2>
        <p>Gross: {result.grossUsdt} USDT · Freearn: {result.freearn.amount} USDT</p>
        <ul className="space-y-1">
          {result.users.map((u) => <li key={u.user}>{u.user}: {u.amount} USDT ({u.wholeCents} whole cents, {u.carryBelowCent} USDT carried)</li>)}
        </ul>
      </section>
      <section aria-label="Dry-run event details" className="space-y-2">
        <h2 className="text-xl font-semibold">What would count?</h2>
        <ol className="space-y-1">
          {result.rows.map(({ event, decision }, i) => <li key={i}>
            View {event.viewId} · {event.user} · {event.amountUsdt} USDT · <strong>{decision}</strong>
          </li>)}
        </ol>
      </section>
    </main>
  );
}
