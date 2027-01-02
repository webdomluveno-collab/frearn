import { getMyFractionalRewards } from "@/lib/db/fractional-wallet";
import { RewardsDashboardPreview } from "@/components/rewards/integrations";
import { CommunityInvitation } from "@/components/community-invitation";
import Link from "next/link";
import { BalanceOverview } from "@/components/fx/balance-overview";
import { getSessionUser } from "@/lib/auth/server";
import { getMyLedger } from "@/lib/db/wallet";
import { summarizeLedger } from "@/lib/wallet/ledger";
import { centsToUsd } from "@/lib/money";
import { PAYOUT_RULES } from "@/lib/withdrawals";
import { displayName, toFxTransaction, weekBuckets } from "@/lib/fx";
import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { getMyDailyEarnings } from "@/lib/db/daily-earnings";
import { DailyGoal } from "@/components/fx/daily-goal";
import { WelcomeGuide } from "@/components/fx/welcome-guide";
import { earnAvailability } from "@/lib/providers/earn-availability";
import { cpxTileStatus, ProviderTileContent, type ProviderTileKey, type ProviderTileStatus } from "@/components/fx/provider-tile";
import { isReferralAttributionEnabled } from "@/lib/referrals/server";
import { Icon } from "@/components/fx/icon";
import { TallyMark } from "@/components/fx/tally";
import { TransactionList } from "@/components/fx/transactions";

export default async function DashboardOverview() {
  const user = await getSessionUser();
  const now = new Date();
  const [txns, fractionalRewards, earnedToday] = await Promise.all([
    getMyLedger(user?.id ?? null), getMyFractionalRewards(user), getMyDailyEarnings(user, now),
  ]);
  const s = summarizeLedger(txns);
  const name = displayName(user?.email);
  const fresh = txns.length === 0;
  const week = weekBuckets(txns, now);
  const weekTotal = week.reduce((sum, b) => sum + b.cents, 0);
  const weekMax = Math.max(1, ...week.map((b) => b.cents));
  const referralEnabled = await isReferralAttributionEnabled();
  const availability = earnAvailability(user, (await headers()).get("host"));
  const goalPreferenceKey = `freearn:daily-target:v1:${createHash("sha256").update(user?.id ?? "").digest("hex").slice(0, 24)}`;
  const providers: Array<{ key: ProviderTileKey; href: string; status: ProviderTileStatus; title?: string }> = [
    { key: "timewall", href: "#timewall", status: availability.timewallLive ? "explore" : "unavailable" },
    { key: "surveys", href: "#surveys", status: cpxTileStatus(availability.cpxStatus) },
  ];
  if (availability.cpxStatus === "active") providers.reverse();
  if (availability.oiiiLive || availability.oiiiLimited || availability.oiiiPilot) {
    providers.splice(1, 0, { key: "oiii", href: "#oiii", status: "limited" });
  }
  if (availability.offerwallggLive || availability.offerwallggPreview) providers.push({
    key: "offerwallgg", href: "#offerwallgg", status: availability.offerwallggLive ? "explore" : "preview",
    title: availability.offerwallggLive ? undefined : "Offerwall.GG Preview",
  });
  if (availability.moneyRainLive) providers.push({ key: "moneyrain", href: "#paid-ads", status: "explore" });
  if (availability.theoremreachLive) providers.push({ key: "theoremreach", href: "#theoremreach", status: "explore" });

  return (
    <>
      <div className="today-heading">
        <div>
          <span className="eyebrow">YOUR CORNER OF FREEARN</span>
          <h1>
            {fresh
              ? `Hey ${name}. Let’s find your thing.`
              : `Welcome back, ${name}.`}
          </h1>
        </div>
        <span className="today-issue">
          AT YOUR PACE.
          <br />
          <b>ON YOUR TERMS.</b>
          <TallyMark size={36} />
        </span>
      </div>
      <RewardsDashboardPreview />
      <section className="dashboard-feature daily-overview-grid" data-reveal>
        <BalanceOverview
          availableCents={s.availableCents}
          pendingCents={s.pendingCents}
          lifetimeCents={s.lifetimeCents}
          fractionalRewards={fractionalRewards}
        />
        <DailyGoal earnedCents={earnedToday} preferenceKey={goalPreferenceKey} />
      </section>
      <div className="payout-reminder">
        <span className="reminder-icon">
          <Icon name="wallet" size={20} />
        </span>
        <p>
          Small minimum. A clear next step.
          <small>
            Revolut / native crypto from{" "}
            {centsToUsd(PAYOUT_RULES.revolut.minimumCents)} · Other crypto /
            Skrill from {centsToUsd(PAYOUT_RULES.sol.minimumCents)} (Skrill fees
            deducted)
          </small>
        </p>
        <Link href="/dashboard/wallet" className="text-link">
          See wallet &amp; history <Icon name="external" size={16} />
        </Link>
      </div>
      {user && fresh && <WelcomeGuide preferenceKey={goalPreferenceKey.replace("daily-target", "welcome-guide")} />}
      <section className="opportunity-section" data-reveal>
        <div className="section-title">
          <div>
            <span className="eyebrow">PICK YOUR KIND OF REWARDING</span>
            <h2>Where to next?</h2>
          </div>
          <Link href="/dashboard/earn" className="text-link">
            Open Earn
          </Link>
        </div>
        {availability.cpxStatus === "paused" && <p className="earn-provider-notice">
          CPX Research is temporarily paused. {availability.timewallLive ? "Explore TimeWall or another available provider in the meantime." : "Check other available providers in Earn."}
        </p>}
        <div className="provider-tiles-grid">
          {providers.map(provider => <Link key={provider.key} href={`/dashboard/earn${provider.href}`} className="provider-tile">
            <ProviderTileContent provider={provider.key} status={provider.status} title={provider.title} />
          </Link>)}
        </div>
      </section>
      {referralEnabled && <section className="surface referral-overview-card">
        <div><span className="eyebrow">GROW TOGETHER</span><h2>Invite friends</h2><p className="muted">View your invitation status and planned milestone rules.</p></div>
        <Link href="/dashboard/referrals" className="text-link">My referrals <Icon name="external" size={16} /></Link>
      </section>}
      <CommunityInvitation />
      <div className="overview-bottom" data-reveal>
        <section className="surface recent-panel">
          <div className="section-title">
            <div>
              <span className="eyebrow">02 / WHAT’S CHANGED</span>
              <h2>{fresh ? "A fresh page." : "Your recent activity."}</h2>
            </div>
            <Link href="/dashboard/transactions" className="text-link">
              See all ↗
            </Link>
          </div>
          {fresh ? (
            <div className="new-activity">
              <TallyMark size={42} />
              <h3>Your story starts here.</h3>
              <p>Your first confirmed reward will appear here.</p>
              <Link href="/dashboard/earn" className="text-link">
                Find an opportunity
              </Link>
            </div>
          ) : (
            <TransactionList
              items={txns.slice(0, 3).map(toFxTransaction)}
              compact
            />
          )}
        </section>
        <section className="surface week-panel">
          <div className="section-title">
            <h2>This week, so far.</h2>
          </div>
          <div className="week-summary">
            <strong>{centsToUsd(weekTotal)}</strong>
            <span>confirmed this week</span>
          </div>
          <div
            className="week-chart"
            role="img"
            aria-label={`Confirmed earnings by day: ${week.map((b) => `${b.label} ${centsToUsd(b.cents)}`).join(", ")}`}
          >
            {week.map((b, i) => (
              <div className={i === 6 ? "current-day" : ""} key={i}>
                <span className="bar-track">
                  <span
                    style={{
                      height: `${Math.max(3, (b.cents / weekMax) * 100)}%`,
                    }}
                    title={centsToUsd(b.cents)}
                  />
                </span>
                <span>{b.day}</span>
              </div>
            ))}
          </div>
          <p className="week-note">Every confirmed activity leaves a mark.</p>
        </section>
      </div>
    </>
  );
}
