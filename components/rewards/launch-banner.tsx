"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { LaunchPromotion } from "@/lib/rewards/launch";
import { Gift } from "./gift";
import styles from "./launch.module.css";
export function LaunchBanner({
  campaign,
  compact = false,
  onBoundary,
  heading = "h2",
}: {
  campaign: LaunchPromotion;
  compact?: boolean;
  onBoundary?: () => void;
  heading?: "h1" | "h2";
}) {
  const Heading = heading;
  const [remaining, setRemaining] = useState(
    Math.max(
      0,
      Date.parse(
        campaign.phase === "upcoming" ? campaign.start : campaign.end,
      ) - Date.parse(campaign.serverTime),
    ),
  );
  const ref = useRef(onBoundary);
  ref.current = onBoundary;
  useEffect(() => {
    const started = performance.now(),
      server = Date.parse(campaign.serverTime),
      target = Date.parse(
        campaign.phase === "upcoming" ? campaign.start : campaign.end,
      );
    let done = false;
    const tick = () => {
      const left = Math.max(0, target - server - (performance.now() - started));
      setRemaining(left);
      if (left === 0 && !done) {
        done = true;
        if (ref.current) ref.current();
        else location.reload();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [campaign.start, campaign.end, campaign.serverTime, campaign.phase]);
  const seconds = Math.floor(remaining / 1000);
  const parts = [
    [Math.floor(seconds / 86400), "days"],
    [Math.floor(seconds / 3600) % 24, "hours"],
    [Math.floor(seconds / 60) % 60, "minutes"],
    [seconds % 60, "seconds"],
  ];
  return (
    <section
      className={`${styles.banner} ${compact ? styles.compact : ""}`}
      aria-labelledby={compact ? "launch-compact-title" : "launch-title"}
    >
      <div className={styles.copy}>
        <span className={styles.eyebrow}>
          FREEARN GRAND OPENING WEEKEND · DEC 11–13
        </span>
        <Heading id={compact ? "launch-compact-title" : "launch-title"}>
          Earn <em>$5.</em>
          <br />
          Unlock a Steam game.
        </Heading>
        <p>
          Celebrate the launch of Freearn Weekly Rewards with a special
          introductory weekend.
        </p>
        <div className={styles.badges}>
          <span>One free mystery game per member</span>
          <span>Keep all normal earnings</span>
        </div>
        <div className={styles.clockLabel}>
          {campaign.phase === "upcoming"
            ? "The good things begin in"
            : "The weekend ends in"}
        </div>
        <div
          className={styles.clock}
          aria-label={
            campaign.phase === "upcoming"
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
        <Link href="/dashboard/rewards" className={styles.cta}>
          {campaign.phase === "upcoming"
            ? "Meet your next little adventure"
            : "Explore the launch weekend"}{" "}
          ↗
        </Link>
        <p className={styles.fine}>
          {campaign.seats} funded introductory places available. Enrollment and
          verified eligible period earnings required; keys wait for financial
          reconciliation. Availability can change before you join.
        </p>
      </div>
      <div className={styles.art}>
        <span className={styles.seal}>
          A LITTLE EXTRA.
          <br />A NEW ADVENTURE.
        </span>
        <Gift />
        <span className={styles.ticket}>FRIDAY $5 → MONDAY $10 ✦</span>
      </div>
      <div className={styles.next}>
        <b>Every week has something ahead.</b>
        <p>
          From December 14, earn a mystery game at every $10 milestone, subject
          to funded weekly limits. Monday 00:00 Europe/Prague. Your old gifts
          stay yours.
        </p>
        <span>
          Regular launch week: {campaign.regularSeats} funded places · up to{" "}
          {campaign.regularCap} games per member.
        </span>
        <details>
          <summary>Eligibility & campaign terms</summary>
          <p>{campaign.terms}</p>
          <p>{campaign.regularTerms}</p>
        </details>
      </div>
    </section>
  );
}
