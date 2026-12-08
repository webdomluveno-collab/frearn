"use client";
import { useId, useRef, useState } from "react";
import Link from "next/link";
import { ActivityScene, type SceneKind } from "@/components/fx/activity-scene";
import { Icon } from "@/components/fx/icon";

const categories: {
  key: SceneKind;
  name: string;
  tag: string;
  title: string;
  text: string;
  provider: string;
  note: string;
  href: string;
}[] = [
  {
    key: "surveys",
    name: "Surveys",
    tag: "YOUR OPINION HAS PLACES TO GO",
    title: "A point of view.\nA new possibility.",
    text: "Share what you think through research partners. Explore surveys that match your profile, with the details in view.",
    provider: "CPX Research · TheoremReach",
    note: "Matching and provider availability vary by account and region.",
    href: "/dashboard/earn#surveys",
  },
  {
    key: "games",
    name: "Games & offers",
    tag: "FIND YOUR NEXT SIDE QUEST",
    title: "New worlds.\nYour kind of challenge.",
    text: "Discover partner games and offers. Check the milestones, device requirements and conditions before you choose what to try.",
    provider: "TimeWall · Offerwall.GG",
    note: "Catalogs vary. Some offers require a purchase or subscription.",
    href: "/dashboard/earn#offers",
  },
  {
    key: "offers",
    name: "Tasks",
    tag: "SMALL TASKS. YOUR OWN RHYTHM.",
    title: "Something to do.\nSomething to discover.",
    text: "Browse tasks and other activities through TimeWall. Find something that suits your time and read the requirements before starting.",
    provider: "TimeWall",
    note: "Rewards require provider verification; eligibility is not guaranteed.",
    href: "/dashboard/earn#timewall",
  },
  {
    key: "ads",
    name: "Paid ads",
    tag: "A DIFFERENT KIND OF AD BREAK",
    title: "A short watch.\nA small possibility.",
    text: "MoneyRain offers paid advertisements where enabled for your account. Verified rewards are reconciled and manually reviewed before credit.",
    provider: "MoneyRain",
    note: "Available only when enabled. Pending rewards cannot be withdrawn.",
    href: "/dashboard/earn#paid-ads",
  },
];
export function DiscoveryExplorer() {
  const [selected, setSelected] = useState(0);
  const id = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const c = categories[selected];
  return (
    <div className="discovery-explorer" data-kind={c.key}>
      <div
        className="discovery-tabs"
        role="tablist"
        aria-label="Explore earning categories"
        onKeyDown={(e) => {
          let next: number | undefined;
          if (e.key === "ArrowRight") next = (selected + 1) % categories.length;
          if (e.key === "ArrowLeft")
            next = (selected + categories.length - 1) % categories.length;
          if (e.key === "Home") next = 0;
          if (e.key === "End") next = categories.length - 1;
          if (next !== undefined) {
            e.preventDefault();
            setSelected(next);
            refs.current[next]?.focus();
          }
        }}
      >
        {categories.map((item, i) => (
          <button
            key={item.key}
            ref={(el) => {
              refs.current[i] = el;
            }}
            id={`${id}-tab-${i}`}
            role="tab"
            aria-selected={i === selected}
            aria-controls={`${id}-panel`}
            tabIndex={i === selected ? 0 : -1}
            onClick={() => setSelected(i)}
          >
            <span className="discovery-tab-index">0{i + 1}</span>
            {item.name}
            <span aria-hidden="true">↗</span>
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel`}
        aria-labelledby={`${id}-tab-${selected}`}
        className="discovery-panel"
      >
        <div className="discovery-panel-art" key={`art-${c.key}`}>
          <ActivityScene kind={c.key} />
          <span className="scene-stamp">
            YOUR TIME.
            <br />
            YOUR PICK.
          </span>
        </div>
        <div className="discovery-panel-copy" key={`copy-${c.key}`}>
          <span className="eyebrow">{c.tag}</span>
          <h3>
            {c.title.split("\n").map((line) => (
              <span key={line}>{line}</span>
            ))}
          </h3>
          <p>{c.text}</p>
          <div className="discovery-provider">
            <span>THROUGH OUR PARTNERS</span>
            <strong>{c.provider}</strong>
          </div>
          <Link className="button button-primary" href={c.href}>
            Explore {c.name.toLowerCase()} <Icon name="external" size={17} />
          </Link>
          <small>{c.note}</small>
        </div>
      </div>
      {/* Keep category deep links available without JavaScript too. */}
      <nav className="discovery-link-index" aria-label="All earning categories">
        {categories.map((item) => (
          <Link key={item.key} href={item.href}>
            {item.name}
            <span aria-hidden="true">↗</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
