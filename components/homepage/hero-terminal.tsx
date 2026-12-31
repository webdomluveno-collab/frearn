'use client';

import { useState } from 'react';
import styles from './hero-terminal.module.css';

const activities = [
  {
    id: 'surveys',
    number: '01',
    name: 'Surveys',
    eyebrow: 'SHARE YOUR POINT OF VIEW',
    title: 'Your perspective has value.',
    detail: 'Find research opportunities matched to your profile. Check the estimated time and requirements before you begin.',
    status: 'MATCHED BY PARTNERS',
  },
  {
    id: 'offers',
    number: '02',
    name: 'Games & offers',
    eyebrow: 'TRY SOMETHING NEW',
    title: 'A new way to spend a spare moment.',
    detail: 'Explore games and partner offers, with milestones and conditions shown before you start.',
    status: 'MILESTONES SHOWN UP FRONT',
  },
  {
    id: 'tasks',
    number: '03',
    name: 'Tasks',
    eyebrow: 'SMALL STEPS COUNT',
    title: 'Choose a task that fits your day.',
    detail: 'Browse available activities at your own pace. Eligibility and rewards vary by partner and region.',
    status: 'YOUR PACE. YOUR PICK.',
  },
] as const;

export function HeroTerminal() {
  const [selectedId, setSelectedId] = useState<(typeof activities)[number]['id']>('surveys');
  const selected = activities.find((activity) => activity.id === selectedId) ?? activities[0];

  return (
    <div className={styles.terminal} role="region" aria-label="Interactive Freearn preview">
      <div className={styles.topbar}>
        <div className={styles.windowDots} aria-hidden="true"><i /><i /><i /></div>
        <span className={styles.productName}>FREARN / FIELD GUIDE</span>
        <span className={styles.previewLabel}><i /> INTERACTIVE PREVIEW</span>
      </div>

      <div className={styles.terminalBody}>
        <div className={styles.terminalIntro}>
          <span>ACTIVITY INDEX <b>03</b></span>
          <span>SELECT A PATH <b>↘</b></span>
        </div>

        <div className={styles.activityTabs} role="group" aria-label="Explore earning activities">
          {activities.map((activity) => (
            <button
              key={activity.id}
              type="button"
              aria-pressed={selectedId === activity.id}
              onClick={() => setSelectedId(activity.id)}
            >
              <span>{activity.number}</span>
              {activity.name}
              <b aria-hidden="true">↗</b>
            </button>
          ))}
        </div>

        <div
          className={styles.activityPanel}
          id="activity-panel"
          aria-live="polite"
          aria-atomic="true"
          key={selected.id}
        >
          <div className={styles.panelMeta}>
            <span>{selected.eyebrow}</span>
            <span className={styles.index}>{selected.number} / 03</span>
          </div>
          <h2>{selected.title}</h2>
          <p>{selected.detail}</p>
          <div className={styles.panelBottom}>
            <span><i /> {selected.status}</span>
            <span aria-hidden="true">↗</span>
          </div>
        </div>

        <div className={styles.terminalFooter}>
          <span>ACTUAL AVAILABILITY AFTER SIGN IN</span>
          <span>NO GUARANTEED EARNINGS</span>
        </div>
      </div>
      <div className={styles.scanline} aria-hidden="true" />
    </div>
  );
}
