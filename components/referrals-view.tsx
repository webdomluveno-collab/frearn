"use client";

import { useRef, useState } from "react";
import { Button, SectionHeading } from "@/components/fx/primitives";
import { Icon } from "@/components/fx/icon";
import { centsToUsd } from "@/lib/money";
import { calculateReferralMilestones, REFERRAL_MILESTONE_CENTS, REFERRAL_REWARD_CENTS } from "@/lib/referrals/policy";
import type { ReferralOverview } from "@/lib/referrals/server";
import styles from "./referrals-view.module.css";

export function ReferralsView({ overview, unavailable = false }: { overview: ReferralOverview; unavailable?: boolean }) {
  const [exampleDollars, setExampleDollars] = useState(20);
  const [copyStatus, setCopyStatus] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const example = calculateReferralMilestones(exampleDollars * 100);
  async function copyInvite() {
    if (!overview.enabled) return;
    try {
      await navigator.clipboard.writeText(overview.inviteLink);
      setCopyStatus("Invitation link copied.");
    } catch {
      inputRef.current?.focus();
      inputRef.current?.select();
      setCopyStatus("Select and copy the invitation link manually.");
    }
  }

  return <>
    <SectionHeading eyebrow="FREEARN REFERRALS" title="Grow together." description="Share Freearn with someone who wants to earn in their spare time. They keep their own rewards." />
    <div className={styles.grid}>
      <section className={styles.hero}>
        <span className={styles.pill}>{overview.enabled ? "Invitation tracking" : "Not yet active"}</span>
        <p className={styles.eyebrow}>ONE FRIEND. REAL EARNINGS.</p>
        <h2>Planned reward: <strong>{centsToUsd(REFERRAL_REWARD_CENTS)}</strong> for every <strong>{centsToUsd(REFERRAL_MILESTONE_CENTS)}</strong> they earn.</h2>
        <p>This program is not paying rewards yet. Only approved provider activity, actual settlement and successful review may qualify once activated.</p>
        {overview.enabled ? <>
          <div className={styles.copy}>
            <label htmlFor="referral-link">Your personal invitation link</label>
            <div className={styles.copyRow}>
              <input id="referral-link" ref={inputRef} readOnly value={overview.inviteLink} onFocus={(event) => event.target.select()} />
              <Button type="button" onClick={copyInvite}>Copy link</Button>
            </div>
            <p className={styles.status} aria-live="polite">{copyStatus}</p>
          </div>
          <div className={styles.registrations}>
            <span>Attributed registrations (includes unverified)</span>
            <strong>{overview.registrations}</strong>
            <p>No financial rewards accrue or become withdrawable at this stage.</p>
          </div>
        </> : <p className={styles.notice} role="status">{unavailable ? "Referrals are temporarily unavailable. Please try again later." : "Invitations and milestone rewards are disabled while eligibility and settlement safeguards are reviewed."}</p>}
      </section>
      <section className={styles.card}>
        <p className={styles.eyebrow}>ILLUSTRATIVE CALCULATOR</p>
        <h2>What could your reward be?</h2>
        <label htmlFor="referral-example">One friend’s eligible net settled earnings: <strong>{centsToUsd(exampleDollars * 100)}</strong></label>
        <input id="referral-example" className={styles.range} type="range" min={0} max={100} step={1} value={exampleDollars} onChange={(e) => setExampleDollars(Number(e.target.value))} />
        <p className={styles.amount}>{centsToUsd(example.theoreticalRewardCents)}</p>
        <p>{example.completed} milestone{example.completed === 1 ? "" : "s"} · hypothetical total only</p>
        <p className={styles.small}>This calculator does not use any actual account earnings and does not create rewards.</p>
      </section>
    </div>
    <section className={styles.card + " " + styles.rules}>
      <p className={styles.eyebrow}>PLANNED PROGRAM TERMS</p>
      <h2>How it would work</h2>
      <div className={styles.steps}>
        <article><span>01</span><h3>Invite</h3><p>Share your private invitation link with people who genuinely want to join. Existing accounts cannot be added retroactively.</p></article>
        <article><span>02</span><h3>Eligible activity</h3><p>Each referred member reaches a full $10 in permitted net settled earnings, after reversals. Earnings from different members are not combined.</p></article>
        <article><span>03</span><h3>Reward review</h3><p>Each full milestone can qualify for one $0.50 referral award only after provider settlement and fraud review. No entitlement exists while the financial program is disabled.</p></article>
      </div>
      <ul className={styles.checklist}>
        <li><Icon name="check" size={16}/> One level only, one account per person. No self-referrals, duplicate accounts, spam or purchased signups.</li>
        <li><Icon name="check" size={16}/> No registration bonus, fees or deposit. Referral credits do not qualify toward another referral milestone.</li>
        <li><Icon name="check" size={16}/> Only approved provider and offer categories qualify. CPX is excluded unless we receive explicit permission.</li>
        <li><Icon name="check" size={16}/> Reversals reduce qualifying earnings. Duplicate milestones must never be awarded twice.</li>
      </ul>
    </section>
  </>;
}
