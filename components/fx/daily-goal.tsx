"use client";
import { useEffect, useState } from "react";
import { centsToUsd } from "@/lib/money";
import { DAILY_TARGETS, DEFAULT_DAILY_TARGET, dailyTarget, type DailyTarget } from "@/lib/wallet/daily-goal";

export function DailyGoal({ earnedCents, preferenceKey }: { earnedCents: number | null; preferenceKey: string }) {
  const [target, setTarget] = useState<DailyTarget>(DEFAULT_DAILY_TARGET);
  useEffect(() => {
    try { setTarget(dailyTarget(window.localStorage.getItem(preferenceKey))); }
    catch { setTarget(DEFAULT_DAILY_TARGET); }
  }, [preferenceKey]);

  function choose(value: DailyTarget) {
    setTarget(value);
    try { window.localStorage.setItem(preferenceKey, String(value)); }
    catch { /* still allow editing for the current page */ }
  }

  const progress = earnedCents === null ? 0 : Math.min(100, Math.max(0, (earnedCents / target) * 100));
  const achieved = earnedCents !== null && earnedCents >= target;
  return (
    <section className="surface daily-goal-panel" aria-label="Your daily goal">
      <div className="daily-goal-heading">
        <div><span className="eyebrow">FREEARN DAILY</span><h2>Today’s personal goal</h2></div>
        <span className="daily-goal-label">{achieved ? "Goal reached" : "Your pace"}</span>
      </div>
      <p className="daily-goal-amount"><strong>{earnedCents === null ? "—" : centsToUsd(earnedCents)}</strong><span> / {centsToUsd(target)}</span></p>
      {earnedCents !== null ? (
        <div role="progressbar" aria-label="Daily goal progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(progress)}
          aria-valuetext={centsToUsd(earnedCents) + " of " + centsToUsd(target)} className="daily-goal-meter">
          {Array.from({ length: 20 }, (_, i) => <span key={i} style={{ "--filled": `${Math.min(100, Math.max(0, (progress - i * 5) * 20))}%` } as React.CSSProperties} />)}
        </div>
      ) : <p className="muted text-sm">Your confirmed earnings are temporarily unavailable.</p>}
      <p className="daily-goal-caption" aria-live="polite">
        {earnedCents === null ? "Refresh to check your progress." : achieved ? "Personal goal reached. Nice work!" : `${centsToUsd(target - earnedCents)} to your goal.`}
      </p>
      <div className="daily-goal-choices" role="group" aria-label="Choose your daily target">
        <span>Set a goal</span>
        {DAILY_TARGETS.map(value => <button key={value} type="button" aria-pressed={target === value} onClick={() => choose(value)}>{centsToUsd(value)}</button>)}
      </div>
      <p className="daily-goal-note">Whole-cent confirmed provider credits, net of reversals; smaller fractions stay in your wallet until credited. Resets at midnight UTC. No extra reward or earnings guarantee.</p>
    </section>
  );
}
