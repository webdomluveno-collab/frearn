"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { LaunchPromotion } from "@/lib/rewards/launch";
import {
  announcementPhase,
  type RewardAnnouncement,
} from "@/lib/rewards/announcement";
import { TelegramLink } from "@/components/community";
import { Gift } from "./gift";
import styles from "./launch.module.css";
export function LaunchBanner({
  campaign,
  compact = false,
  onBoundary,
  heading = "h2",
}: {
  campaign: LaunchPromotion | RewardAnnouncement;
  compact?: boolean;
  onBoundary?: () => void;
  heading?: "h1" | "h2";
}) {
  const Heading = heading,
    router = useRouter();
  const [now, setNow] = useState(Date.parse(campaign.serverTime));
  const ref = useRef(onBoundary);
  ref.current = onBoundary;
  const refresh = useRef(() => router.refresh());
  refresh.current = () => router.refresh();
  useEffect(() => {
    const started = performance.now(),
      server = Date.parse(campaign.serverTime);
    let previous = announcementPhase(server);
    const tick = () => {
      const time = server + (performance.now() - started);
      setNow(time);
      const next = announcementPhase(time);
      if (next !== previous) {
        previous = next;
        if (ref.current) ref.current();
        else refresh.current();
      }
    };
    tick();
    if (previous === "weekly") return;
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [campaign.serverTime]);
  const phase = announcementPhase(now),
    weekly = phase === "weekly";
  // A boundary refresh must confirm availability again; a past weekend never opens a new week.
  const available =
    phase === campaign.phase &&
    (!("available" in campaign) || campaign.available);
  // A calendar phase is not confirmation that enrollment is open.
  if (!available || phase === "upcoming") {
    const titleId = compact ? "launch-compact-title" : "launch-title";
    return (
      <section
        className={`${styles.banner} ${compact ? styles.compact : ""}`}
        aria-labelledby={titleId}
        data-rewards-phase={phase}
      >
        <div className={styles.copy}>
          <span className={styles.eyebrow}>FREEARN WEEKLY REWARDS</span>
          <span className={styles.status}>Participation is currently closed</span>
          <Heading id={titleId}>Weekly Rewards</Heading>
          <p>
            We’ll announce when the next challenge opens. Your regular earnings
            and any games you’ve already earned are unaffected.
          </p>
          <div className={styles.actions}>
            <Link href="/dashboard/rewards" className={styles.cta}>
              View Rewards <span aria-hidden>↗</span>
            </Link>
            <TelegramLink className={styles.telegram} />
          </div>
        </div>
        <div className={styles.art}><Gift /></div>
      </section>
    );
  }
  const remaining = weekly
    ? 0
    : Math.max(
        0,
        Date.parse(campaign.end) - now,
      );
  const seconds = Math.floor(remaining / 1000);
  const parts = [
    [Math.floor(seconds / 86400), "days"],
    [Math.floor(seconds / 3600) % 24, "hours"],
    [Math.floor(seconds / 60) % 60, "minutes"],
    [seconds % 60, "seconds"],
  ];
  const status = weekly ? "Weekly Rewards · This week" : "Grand Opening Weekend · Live";
  return (
    <section
      className={`${styles.banner} ${compact ? styles.compact : ""}`}
      aria-labelledby={compact ? "launch-compact-title" : "launch-title"}
      data-rewards-phase={phase}
    >
      <div className={styles.copy}>
        <span className={styles.eyebrow}>
          {weekly
            ? "FREEARN WEEKLY REWARDS"
            : "FREEARN GRAND OPENING WEEKEND · DEC 11–13"}
        </span>
        <span className={styles.status}>{status}</span>
        <Heading id={compact ? "launch-compact-title" : "launch-title"}>
          Earn <em>{weekly ? "$10." : "$5."}</em>
          <br /> Unlock a Steam game.
        </Heading>
        <p>
          {weekly
            ? "Unlock a mystery Steam game for every $10 in eligible weekly earnings."
            : "During Grand Opening Weekend, earn $5 in eligible rewards and unlock 1 mystery Steam game."}
        </p>
        <div className={styles.badges}>
          <span>
            {weekly ? "Mystery Steam games" : "One mystery game per member"}
          </span>
          <span>Games are extra rewards</span>
        </div>
        <p className={styles.trust}>
          Keep all your normal earnings. Games are extra rewards.
        </p>
        {!weekly && (
          <>
            <div className={styles.clockLabel}>The weekend ends in</div>
            <div className={styles.clock} aria-label="Time until the weekend ends">
              {parts.map(([n, label]) => (
                <span key={label}>
                  <b>{String(n).padStart(2, "0")}</b>
                  <small>{label}</small>
                </span>
              ))}
            </div>
          </>
        )}
        <div className={styles.actions}>
          <Link href="/dashboard/rewards" className={styles.cta}>
            Explore Rewards <span aria-hidden>↗</span>
          </Link>
          <TelegramLink className={styles.telegram} />
        </div>
        <p className={styles.fine}>
          Join the current challenge to participate. Eligible rewards are verified
          before your game is ready.
        </p>
      </div>
      <div className={styles.art}>
        <span className={styles.seal}>
          A LITTLE EXTRA.
          <br />A NEW ADVENTURE.
        </span>
        <Gift />
        <span className={styles.ticket}>
          {weekly ? "YOUR EARNINGS UNLOCK MORE ✦" : "GRAND OPENING WEEKEND ✦"}
        </span>
      </div>
      {!compact && (
        <div className={styles.next}>
          <b>{weekly ? "Your earnings unlock more." : "This weekend’s challenge"}</b>
          <p>Games are extra rewards. Your normal earnings remain unchanged.</p>
          <details>
            <summary>Eligibility &amp; campaign terms</summary>
            <p>{weekly ? campaign.regularTerms : campaign.terms}</p>
          </details>
        </div>
      )}
    </section>
  );
}
