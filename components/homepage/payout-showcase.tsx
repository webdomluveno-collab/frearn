'use client';

import { useEffect, useState } from 'react';
import { centsToUsd } from '@/lib/money';
import { MIN_PAYOUT_EXAMPLES } from '@/lib/payout-showcase';
import styles from './payout-showcase.module.css';

export function PayoutShowcase({ amountsCents }: { amountsCents: readonly number[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [hovered, setHovered] = useState(false);
  const count = amountsCents.length;
  const currentIndex = count ? index % count : 0;
  const autoPaused = paused || reducedMotion || hovered;

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(query.matches);
    sync();
    if (typeof query.addEventListener === 'function') {
      query.addEventListener('change', sync);
      return () => query.removeEventListener('change', sync);
    }
    // Older Safari exposes the legacy listener API instead.
    query.addListener(sync);
    return () => query.removeListener(sync);
  }, []);
  useEffect(() => {
    if (autoPaused || count < MIN_PAYOUT_EXAMPLES) return;
    const timer = window.setInterval(() => setIndex((previous) => (previous + 1) % count), Math.ceil(60_000 / count));
    return () => window.clearInterval(timer);
  }, [autoPaused, count]);

  if (count < MIN_PAYOUT_EXAMPLES || amountsCents.some((amount) => !Number.isSafeInteger(amount) || amount <= 0)) return null;

  function move(delta: number) {
    setPaused(true);
    setIndex((current) => (current + delta + count) % count);
  }

  return (
    <section className={styles.panel} aria-labelledby="payout-showcase-title" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <div className={styles.intro}>
        <p className={styles.eyebrow}><span aria-hidden="true">✓</span> COMMUNITY PAYOUTS</p>
        <h2 id="payout-showcase-title">Real withdrawal examples.</h2>
        <p className={styles.note}>Requests marked paid by Freearn, shown anonymously. Recorded amounts before applicable fees. Updated periodically.</p>
      </div>
      <div className={styles.detail}>
        <div className={styles.amountBlock} aria-live={autoPaused ? 'polite' : 'off'} aria-atomic="true">
          <span className={styles.status}>MARKED PAID</span>
          <strong className={styles.amount}>{centsToUsd(amountsCents[currentIndex])}</strong>
          <span className={styles.position}>Example {currentIndex + 1} of {count}</span>
        </div>
        <div className={styles.controls} aria-label="Withdrawal examples controls">
          <button type="button" className={styles.arrow} onClick={() => move(-1)} aria-label="Previous withdrawal example">‹</button>
          {!reducedMotion && <button type="button" className={styles.toggle} onClick={() => setPaused((value) => !value)}>{paused ? 'Resume' : 'Pause'}</button>}
          <button type="button" className={styles.arrow} onClick={() => move(1)} aria-label="Next withdrawal example">›</button>
        </div>
      </div>
    </section>
  );
}
