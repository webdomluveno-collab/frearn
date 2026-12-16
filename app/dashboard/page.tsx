import { getMyFractionalRewards } from "@/lib/db/fractional-wallet";
import { RewardsDashboardPreview } from "@/components/rewards/integrations";
import { CommunityInvitation } from "@/components/community-invitation";
import Link from "next/link";
import Image from "next/image";
import { BalanceOverview } from "@/components/fx/balance-overview";
import { ActivityScene } from "@/components/fx/activity-scene";
import { getSessionUser } from "@/lib/auth/server";
import { getMyLedger } from "@/lib/db/wallet";
import { summarizeLedger } from "@/lib/wallet/ledger";
import { centsToUsd } from "@/lib/money";
import { PAYOUT_RULES } from "@/lib/withdrawals";
import { displayName, toFxTransaction, weekBuckets } from "@/lib/fx";
import { getSurveyWall } from "@/lib/providers";
import { ButtonLink } from "@/components/fx/primitives";
import { Icon } from "@/components/fx/icon";
import { TallyMark } from "@/components/fx/tally";
import { TransactionList } from "@/components/fx/transactions";

export default async function DashboardOverview() {
  const user = await getSessionUser();
  const [txns, fractionalRewards] = await Promise.all([getMyLedger(user?.id ?? null), getMyFractionalRewards(user)]);
  const s = summarizeLedger(txns);
  const name = displayName(user?.email);
  const fresh = txns.length === 0;
  const week = weekBuckets(txns);
  const weekTotal = week.reduce((sum, b) => sum + b.cents, 0);
  const weekMax = Math.max(1, ...week.map((b) => b.cents));
  const cpxLive = getSurveyWall("cpx")?.isConfigured() ?? false;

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
      <section className="dashboard-feature" data-reveal>
        <div className="dashboard-discovery">
          <div className="dashboard-discovery-copy">
            <span className="eyebrow">
              A LITTLE CURIOSITY. A NEW POSSIBILITY.
            </span>
            <h2>
              FIND YOUR
              <br />
              NEXT THING.
            </h2>
            <p>
              Survey, game or task? There’s more than one way to make your spare
              time yours.
            </p>
            <ButtonLink href="/dashboard/earn">
              Explore Earn <Icon name="external" size={17} />
            </ButtonLink>
          </div>
          <Image
            src="/brand/discovery-world-small.webp"
            alt=""
            width={620}
            height={620}
            sizes="(max-width: 600px) 70vw, 35vw"
            className="dashboard-world"
          />
        </div>
        <BalanceOverview
          availableCents={s.availableCents}
          pendingCents={s.pendingCents}
          lifetimeCents={s.lifetimeCents}
          fractionalRewards={fractionalRewards}
        />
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
        <div className="provider-shelf">
          <Link
            href="/dashboard/earn#surveys"
            className="provider-card"
            aria-label={`Surveys, ${cpxLive ? "available now" : "preparing for your region"}`}
          >
            <ActivityScene kind="surveys" />
            <div>
              <h3>Surveys</h3>
              <span>
                {cpxLive ? "Available now" : "Preparing for your region"}
              </span>
            </div>
            <Icon name="chevron" size={18} />
          </Link>
          <Link
            href="/dashboard/earn#timewall"
            className="provider-card"
            aria-label="TimeWall tasks and surveys"
          >
            <ActivityScene kind="games" />
            <div>
              <h3>TimeWall</h3>
              <span>Surveys, games &amp; tasks</span>
            </div>
            <Icon name="chevron" size={18} />
          </Link>
        </div>
      </section>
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
