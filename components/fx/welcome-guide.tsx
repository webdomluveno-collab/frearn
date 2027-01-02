"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { Icon, type IconName } from "./icon";
import { centsToUsd } from "@/lib/money";
import { NATIVE_CRYPTO_NAMES, PAYOUT_RULES } from "@/lib/withdrawals";
import styles from "./welcome-guide.module.css";

const steps: { icon: IconName; title: string; detail: string; link: string; href: string }[] = [
  {
    icon: "search",
    title: "Find your first opportunity",
    detail: "Explore surveys, offers and tasks. Read the requirements before you start; availability varies by provider and country.",
    link: "Explore Earn",
    href: "/dashboard/earn",
  },
  {
    icon: "check",
    title: "Follow your rewards",
    detail: "A reward appears once the provider confirms your activity. Unconfirmed or rejected activities do not count as earned cash.",
    link: "See transactions",
    href: "/dashboard/transactions",
  },
  {
    icon: "wallet",
    title: "Withdraw when you're ready",
    detail: `Minimums: ${centsToUsd(PAYOUT_RULES.revolut.minimumCents)} for Revolut and ${NATIVE_CRYPTO_NAMES}; ${centsToUsd(PAYOUT_RULES.sol.minimumCents)} for other supported methods. Skrill fees are deducted. Withdrawals are reviewed manually.`,
    link: "Open your wallet",
    href: "/dashboard/wallet",
  },
];

/** A local, account-scoped reminder. No balance changes, incentives or server writes. */
export function WelcomeGuide({ preferenceKey }: { preferenceKey: string }) {
  const heading = useId();
  const [preference, setPreference] = useState<{ key: string; dismissed: boolean } | null>(null);

  useEffect(() => {
    let dismissed = false;
    try { dismissed = window.localStorage.getItem(preferenceKey) === "dismissed"; }
    catch { /* The guide remains available if storage is restricted. */ }
    setPreference({ key: preferenceKey, dismissed });
  }, [preferenceKey]);

  function dismiss() {
    setPreference({ key: preferenceKey, dismissed: true });
    try { window.localStorage.setItem(preferenceKey, "dismissed"); }
    catch { /* Keep it dismissed for this mounted view. */ }
  }

  // Do not briefly expose the previous account's preference or flash a dismissed guide during hydration.
  if (!preference || preference.key !== preferenceKey || preference.dismissed) return null;

  return (
    <section className={`surface ${styles.guide}`} aria-labelledby={heading}>
      <div className={styles.heading}>
        <div>
          <span className={styles.kicker}>YOUR FIRST STEPS</span>
          <h2 id={heading}>Make yourself at home.</h2>
          <p>Three simple steps to get started, at your own pace.</p>
        </div>
        <button type="button" className={styles.dismiss} onClick={dismiss} aria-label="Hide welcome guide">
          <Icon name="close" size={17} />
          <span>Hide guide</span>
        </button>
      </div>
      <ol className={styles.steps}>
        {steps.map((step, index) => (
          <li key={step.href} className={styles.step}>
            <div className={styles.stepMark} aria-hidden="true"><span>{String(index + 1).padStart(2, "0")}</span><Icon name={step.icon} size={23} /></div>
            <div className={styles.stepCopy}>
              <h3>{step.title}</h3>
              <p>{step.detail}</p>
              <Link className={styles.stepLink} href={step.href}>{step.link}<Icon name="chevron" size={16} /></Link>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
