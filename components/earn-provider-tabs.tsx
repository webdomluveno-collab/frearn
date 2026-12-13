"use client";

import Link from "next/link";
import { ActivityScene } from "./fx/activity-scene";
import { useEffect, useMemo, useRef, useState } from "react";
import { CpxSurveyWall } from "./cpx-survey-wall";
import { TheoremreachWall } from "./theoremreach-wall";
import { TimewallWall } from "./timewall-wall";
import { OfferwallggPreview } from "./offerwallgg-preview";
import { Badge } from "./fx/primitives";
import { Icon } from "./fx/icon";

type ProviderKey = "all" | "surveys" | "timewall" | "theoremreach" | "offerwallgg" | "moneyrain" | "oiii";

interface EarnTab {
  key: ProviderKey;
  label: string;
  hash: string;
}

const ALL_TAB: EarnTab = { key: "all", label: "All opportunities", hash: "#all" };

const BASE_TABS: EarnTab[] = [
  { key: "surveys", label: "Surveys", hash: "#surveys" },
  { key: "timewall", label: "TimeWall", hash: "#timewall" },
];

const THEOREMREACH_TAB: EarnTab = {
  key: "theoremreach",
  label: "TheoremReach",
  hash: "#theoremreach",
};

const OFFERWALLGG_PREVIEW_TAB: EarnTab = { key: "offerwallgg", label: "Offerwall.GG Preview", hash: "#offerwallgg" };
const OFFERWALLGG_LIVE_TAB: EarnTab = { key: "offerwallgg", label: "Offerwall.GG", hash: "#offerwallgg" };

const MONEYRAIN_TAB: EarnTab = { key: "moneyrain", label: "Paid ads", hash: "#paid-ads" };

const OIII_TAB: EarnTab = { key: "oiii", label: "Oiii Surveys", hash: "#oiii" };

type DirectoryGroup = { label: string; providers: Array<Exclude<ProviderKey, "all">> };

const DIRECTORY_GROUPS: DirectoryGroup[] = [
  { label: "Surveys", providers: ["surveys", "theoremreach", "oiii"] },
  { label: "Offers, games & tasks", providers: ["offerwallgg", "timewall"] },
  { label: "Paid ads", providers: ["moneyrain"] },
];

function tabForHash(tabs: EarnTab[], hash: string): ProviderKey {
  // The old empty AdGem tab is retired. Preserve existing #offers bookmarks.
  if (hash === "#offers") return tabs.some((t) => t.key === "offerwallgg") ? "offerwallgg" : "timewall";
  return tabs.find((t) => t.hash === hash)?.key ?? "all";
}

/**
 * Earn provider selector. Accessible tablist (arrow-key navigation, roving
 * tabindex); only the selected provider's panel is mounted (CPX and the
 * admin-only Offerwall.GG preview use iframes; TimeWall opens in a new tab).
 * Defaults to the first-party directory. A provider opens only after selection.
 * The selection syncs to the URL hash so provider cards elsewhere can
 * deep-link to a tab without full-page navigation.
 *
 * TimeWall is live for all authenticated users: its wall URL is minted
 * server-side per session and opened in a new tab.
 */
export function EarnProviderTabs({ cpxLive, theoremreachLive = false, offerwallggPreview = false, offerwallggLive = false, moneyRainLive = false, moneyRainPending = null, oiiiLive = false }: { cpxLive: boolean; theoremreachLive?: boolean; offerwallggPreview?: boolean; offerwallggLive?: boolean; moneyRainLive?: boolean; moneyRainPending?: {count:number;share:string} | null; oiiiLive?: boolean }) {
  const TABS = useMemo(() => [ALL_TAB, BASE_TABS[0], ...(oiiiLive ? [OIII_TAB] : []), ...(offerwallggLive ? [OFFERWALLGG_LIVE_TAB] : offerwallggPreview ? [OFFERWALLGG_PREVIEW_TAB] : []), BASE_TABS[1], ...(theoremreachLive ? [THEOREMREACH_TAB] : []), ...(moneyRainLive ? [MONEYRAIN_TAB] : [])], [theoremreachLive, offerwallggPreview, offerwallggLive, moneyRainLive, oiiiLive]);
  const [selected, setSelected] = useState<ProviderKey>("all");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Preserve known deep links; no/unknown hash shows the directory.
  useEffect(() => {
    setSelected(tabForHash(TABS, window.location.hash));
    const onHash = () => setSelected(tabForHash(TABS, window.location.hash));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [TABS]);

  function select(key: ProviderKey) {
    const valid = TABS.some((t) => t.key === key) ? key : "all";
    setSelected(valid);
    const hash = TABS.find((t) => t.key === valid)?.hash ?? "#all";
    if (window.location.hash !== hash) {
      window.history.replaceState(null, "", hash);
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const idx = TABS.findIndex((t) => t.key === selected);
    let next: number | null = null;
    if (e.key === "ArrowRight") next = (idx + 1) % TABS.length;
    else if (e.key === "ArrowLeft") next = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TABS.length - 1;
    if (next !== null) {
      e.preventDefault();
      select(TABS[next].key);
      tabRefs.current[next]?.focus();
    }
  }

  const directory: Record<Exclude<ProviderKey, "all">, { title: string; summary: string; tag: string }> = {
    surveys: { title: "CPX Research", summary: "Find surveys matched to your profile.", tag: cpxLive ? "Surveys" : "Availability varies" },
    theoremreach: { title: "TheoremReach", summary: "See surveys available for your profile.", tag: "Surveys" },
    oiii: { title: "Oiii Surveys", summary: "Browse the Oiii survey wall.", tag: "Surveys" },
    offerwallgg: { title: offerwallggLive ? "Offerwall.GG" : "Offerwall.GG Preview", summary: offerwallggLive ? "Browse offers, surveys, games and short ads." : "Admin preview. No rewards.", tag: offerwallggLive ? "Mixed activities" : "Admin only" },
    timewall: { title: "TimeWall", summary: "Browse games, tasks and other opportunities.", tag: "Mixed activities" },
    moneyrain: { title: "MoneyRain", summary: "Watch short ads or claim a small hourly reward.", tag: "Paid ads" },
  };

  function openProvider(key: Exclude<ProviderKey, "all">) {
    select(key);
    requestAnimationFrame(() => document.getElementById(`earn-panel-${key}`)?.focus());
  }

  return (
    <div className="space-y-4">
      <div className="earn-toolbar">
        <div className="category-tabs" role="tablist" aria-label="Earning opportunities" onKeyDown={onKeyDown}>
          {TABS.map((t, i) => (
            <button
              key={t.key}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              role="tab"
              aria-label={t.label}
              id={`earn-tab-${t.key}`}
              aria-selected={selected === t.key}
              aria-controls={`earn-panel-${t.key}`}
              tabIndex={selected === t.key ? 0 : -1}
              onClick={() => select(t.key)}
              className={selected === t.key ? "selected" : ""}
            >
              <span className="provider-tab-illustration" aria-hidden="true"><ActivityScene kind={t.key === "surveys" || t.key === "theoremreach" || t.key === "oiii" ? "surveys" : t.key === "moneyrain" ? "ads" : t.key === "timewall" ? "offers" : "games"}/></span>
              <span className="provider-tab-copy"><strong>{t.label}</strong><small>{t.key === "all" ? "Surveys, offers & ads" : t.key === "surveys" ? "Share your perspective" : t.key === "theoremreach" ? "Take surveys and earn" : t.key === "moneyrain" ? "Short ads with small rewards" : t.key === "oiii" ? "Surveys via Oiii" : t.key === "offerwallgg" ? (offerwallggLive ? "Offers, surveys & games" : "Admin-only, no rewards") : "Games, offers & tasks"}</small></span>
              <Icon name="chevron" size={17} />
            </button>
          ))}
        </div>
      </div>

      <div
        role="tabpanel"
        id={`earn-panel-${selected}`}
        aria-labelledby={`earn-tab-${selected}`}
        tabIndex={-1}
      >
        {selected === "all" ? (
          <section aria-label="All earning opportunities" className="space-y-7">
            <div className="section-title"><div>
              <h2>All opportunities</h2>
              <p>Pick a provider below to see what’s available to you.</p>
            </div></div>
            {DIRECTORY_GROUPS.map((group) => {
              const available = group.providers.filter((key) => TABS.some((tab) => tab.key === key));
              if (available.length === 0) return null;
              return (
                <section key={group.label} aria-label={group.label} className="space-y-3">
                  <h3 className="text-base font-semibold">{group.label}</h3>
                  <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {available.map((key) => {
                      const option = directory[key];
                      return <li key={key} className="h-full">
                        <button type="button" className="surface flex h-full w-full items-start justify-between gap-3 rounded-2xl p-4 text-left hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2" onClick={() => openProvider(key)}>
                          <span className="space-y-2"><Badge>{option.tag}</Badge><strong className="block">{option.title}</strong><span className="muted block text-sm">{option.summary}</span></span>
                          <span aria-hidden="true"><Icon name="chevron" size={17} /></span>
                        </button>
                      </li>;
                    })}
                  </ul>
                </section>
              );
            })}
            <div className="feed-note">
              <Icon name="help" size={17} />
              <p>Availability varies by country and device. Check each provider’s reward and requirements before you start.</p>
            </div>
          </section>
        ) : selected === "surveys" ? (
          <section aria-label="Surveys" className="space-y-4">
            <div className="section-title">
              <div>
                <h2>Surveys</h2>
                <p>Complete surveys matched to your profile and earn rewards.</p>
              </div>
            </div>
            {cpxLive ? (
              <CpxSurveyWall />
            ) : (
              <div className="surface muted-panel provider-unavailable">
                <span className="provider-state-symbol" aria-hidden="true"><Icon name="survey" size={30} /></span>
                <p>
                  <strong>We&apos;re preparing surveys for your region.</strong>
                </p>
                <p className="muted">
                  Availability varies by country and profile. Complete your{" "}
                  <Link href="/dashboard/profile" className="text-link">profile</Link> so we can match
                  you with relevant opportunities as soon as they open.
                </p>
              </div>
            )}
          </section>
        ) : selected === "theoremreach" ? (
          <section aria-label="TheoremReach" className="space-y-4">
            <div className="section-title">
              <div>
                <h2>TheoremReach</h2>
                <p>Complete surveys matched to your profile and earn rewards.</p>
              </div>
            </div>
            <TheoremreachWall />
          </section>
        ) : selected === "offerwallgg" ? (
          <section aria-label={offerwallggLive ? "Offerwall.GG" : "Offerwall.GG Preview"} className="space-y-4">
            <div className="section-title"><div><h2>{offerwallggLive ? "Offerwall.GG" : "Offerwall.GG Preview"}</h2><p>{offerwallggLive ? "Earn from surveys, offers, games, and short ads. Ad rewards below 1¢ add up until a whole cent moves to your balance." : "Admin preview only. No rewards are credited."}</p></div></div>
            <OfferwallggPreview />
          </section>
        ) : selected === "oiii" && oiiiLive ? (
          <section aria-label="Oiii Surveys" className="space-y-4">
            <div className="section-title"><div>
              <h2>Oiii Surveys</h2>
              <p>These surveys are managed by Oiii and may open its TimeWall profile. This is separate from the direct TimeWall tab.</p>
            </div><Badge>Oiii</Badge></div>
            <div className="surface muted-panel provider-unavailable">
              <p className="muted">Freearn shares 50% of verified Oiii publisher payments. Rewards are reviewed before they enter the Freearn balance.</p>
              <a className="btn btn-primary" href="/api/providers/oiii/wall" target="_blank" rel="noopener noreferrer">
                Open Oiii Surveys <Icon name="external" size={17} />
              </a>
            </div>
          </section>
        ) : selected === "moneyrain" && moneyRainLive ? (
          <section aria-label="Paid ads by MoneyRain" className="space-y-4">
            <div className="section-title"><div>
              <h2>Paid ads</h2>
              <p>Watch short ads or claim a small hourly reward with MoneyRain. No surveys here.</p>
            </div><Badge>MoneyRain</Badge></div>
            <div className="surface muted-panel provider-unavailable">
              <span className="provider-state-symbol" aria-hidden="true"><Icon name="task" size={30} /></span>
              <p><strong>Small rewards, checked before they enter your balance.</strong></p>
              <p className="muted">Freearn shares 50% of verified MoneyRain rewards. Pending rewards cannot be withdrawn. Fractions below a cent carry forward after approval.</p>
              {moneyRainPending && <p aria-live="polite">Pending review: {moneyRainPending.count} · {moneyRainPending.share} USDT equivalent</p>}
              <a className="text-link inline-flex min-h-[44px] items-center gap-2" href="/api/providers/moneyrain/wall" target="_blank" rel="noopener noreferrer">
                Open MoneyRain <Icon name="external" size={17} />
              </a>
            </div>
          </section>
        ) : selected === "timewall" ? (
          <section aria-label="TimeWall" className="space-y-4">
            <div className="section-title">
              <div>
                <h2>TimeWall</h2>
                <p>Surveys, tasks, games and more. Availability varies by location and eligibility.</p>
              </div>
            </div>
            <TimewallWall />
          </section>
        ) : null}
      </div>

      {selected !== "all" && <section className="partner-section">
        <div className="section-title">
          <div>
            <h2>Where your rewards come from</h2>
            <p>Live provider status, with the same clear reward details.</p>
          </div>
          <Badge>Live status</Badge>
        </div>
        <div className="partner-list">
          <button onClick={() => select("surveys")}>
            <span className="partner-monogram">C</span>
            <span>
              <strong>Share your perspective</strong>
              <span>CPX Research · {cpxLive ? "Available now" : "Preparing for your region"}</span>
            </span>
            <Icon name="external" size={17} />
          </button>
          {(offerwallggPreview || offerwallggLive) && (
            <button onClick={() => select("offerwallgg")}>
              <span className="partner-monogram">O</span>
              <span><strong>{offerwallggLive ? "Offerwall.GG" : "Offerwall.GG Preview"}</strong><span>{offerwallggLive ? "Available now" : "Admin-only · No rewards"}</span></span>
              <Icon name="external" size={17} />
            </button>
          )}
          <button onClick={() => select("timewall")}>
            <span className="partner-monogram">T</span>
            <span>
              <strong>Do tasks and more</strong>
              <span>TimeWall · Open in a new tab</span>
            </span>
            <Icon name="external" size={17} />
          </button>
          {moneyRainLive && (
            <button onClick={() => select("moneyrain")}>
              <span className="partner-monogram">M</span>
              <span><strong>Watch short ads</strong><span>MoneyRain · Manual reward review</span></span>
              <Icon name="external" size={17} />
            </button>
          )}
          {theoremreachLive && (
            <button onClick={() => select("theoremreach")}>
              <span className="partner-monogram">T</span>
              <span>
                <strong>Share your perspective</strong>
                <span>TheoremReach · Open in a new tab</span>
              </span>
              <Icon name="external" size={17} />
            </button>
          )}
        </div>
        <div className="feed-note">
          <Icon name="help" size={17} />
          <p>
            Rewards and times are estimates. Eligibility and completion requirements vary. Always
            review the details first.
          </p>
        </div>
      </section>}
    </div>
  );
}
