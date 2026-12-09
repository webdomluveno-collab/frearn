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
  const remaining = weekly
    ? 0
    : Math.max(
        0,
        Date.parse(phase === "upcoming" ? campaign.start : campaign.end) - now,
      );
  const seconds = Math.floor(remaining / 1000);
  const parts = [
    [Math.floor(seconds / 86400), "days"],
    [Math.floor(seconds / 3600) % 24, "hours"],
    [Math.floor(seconds / 60) % 60, "minutes"],
    [seconds % 60, "seconds"],
  ];
  const status =
    phase === "upcoming"
      ? "Starts Friday · Dec 11–13"
      : available
        ? weekly
          ? "Weekly Rewards · This week"
          : "Grand Opening Weekend · Live"
        : "Participation is currently unavailable";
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
          {phase === "upcoming"
            ? "Freearn Weekly Rewards begins this Friday. During Grand Opening Weekend, earn $5 in eligible rewards and unlock a mystery Steam game."
            : weekly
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
            <div className={styles.clockLabel}>
              {phase === "upcoming"
                ? "Starts Friday in"
                : "The weekend ends in"}
            </div>
            <div
              className={styles.clock}
              aria-label={
                phase === "upcoming"
                  ? "Time until launch"
                  : "Time until the regular challenge"
              }
            >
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
          {phase === "upcoming"
            ? "Coming soon. Participation is not open yet."
            : available
              ? "Join the current challenge to participate. Eligible rewards are verified before your game is ready."
              : "New participation is not open right now. Check back for updates. Your existing rewards stay yours."}
        </p>
      </div>
      <div className={styles.art}>
        <span className={styles.seal}>
          A LITTLE EXTRA.
          <br />A NEW ADVENTURE.
        </span>
        <Gift />
        <span className={styles.ticket}>
          {weekly ? "YOUR EARNINGS UNLOCK MORE ✦" : "FRIDAY $5 → MONDAY $10 ✦"}
        </span>
      </div>
      {!compact && (
        <div className={styles.next}>
          <b>
            {weekly
              ? "Your earnings unlock more."
              : "Every week has something ahead."}
          </b>
          <p>
            {weekly
              ? "Weekly challenges run Monday to Monday, 00:00 Europe/Prague. A mystery Steam game is an extra reward. Your normal earnings remain unchanged."
              : "Starting Monday, unlock a mystery Steam game for every $10 in eligible weekly earnings."}
          </p>
          {!weekly && (
            <p>
              December 14, 00:00 Europe/Prague. Your earned rewards stay yours.
            </p>
          )}
          <details>
            <summary>Eligibility & campaign terms</summary>
            {!weekly && <p>{campaign.terms}</p>}
            <p>{campaign.regularTerms}</p>
          </details>
        </div>
      )}
    </section>
  );
}
