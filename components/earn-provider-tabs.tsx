"use client";

import Link from "next/link";
import { Flame } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CpxSurveyWall } from "./cpx-survey-wall";
import { TheoremreachWall } from "./theoremreach-wall";
import { TimewallWall } from "./timewall-wall";
import { OfferwallggPreview } from "./offerwallgg-preview";
import { Badge } from "./fx/primitives";
import { Icon, type IconName } from "./fx/icon";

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
  { label: "Quick tasks", providers: ["timewall"] },
  { label: "Games & offers", providers: ["offerwallgg"] },
  { label: "Paid ads", providers: ["moneyrain"] },
];

function tabForHash(tabs: EarnTab[], hash: string): ProviderKey {
  // The old empty AdGem tab is retired. Preserve existing #offers bookmarks.
  if (hash === "#offers") return tabs.some((t) => t.key === "offerwallgg") ? "offerwallgg" : "timewall";
  return tabs.find((t) => t.hash === hash)?.key ?? "surveys";
}

/**
 * Earn provider selector. Accessible tablist (arrow-key navigation, roving
 * tabindex); only the selected provider's panel is mounted (CPX and the
 * admin-only Offerwall.GG preview use iframes; TimeWall opens in a new tab).
 * Defaults to CPX, with a direct route into each activity above the wall.
 * The selection syncs to the URL hash so provider cards elsewhere can
 * deep-link to a tab without full-page navigation.
 *
 * TimeWall is live for all authenticated users: its wall URL is minted
 * server-side per session and opened in a new tab.
 */
export function EarnProviderTabs({ cpxLive, theoremreachLive = false, offerwallggPreview = false, offerwallggLive = false, moneyRainLive = false, moneyRainPending = null, oiiiLive = false, oiiiPilot = false }: { cpxLive: boolean; theoremreachLive?: boolean; offerwallggPreview?: boolean; offerwallggLive?: boolean; moneyRainLive?: boolean; moneyRainPending?: {count:number;share:string} | null; oiiiLive?: boolean; oiiiPilot?: boolean }) {
  const oiiiAvailable = oiiiLive || oiiiPilot;
  const oiiiLaunch = oiiiPilot ? "/api/providers/oiii/pilot" : "/api/providers/oiii/wall";
  const [showOiii, setShowOiii] = useState(false);
  const TABS = useMemo(() => [
    BASE_TABS[0],
    ...(oiiiAvailable ? [OIII_TAB] : []),
    ...BASE_TABS.slice(1),
    ...(offerwallggLive ? [OFFERWALLGG_LIVE_TAB] : offerwallggPreview ? [OFFERWALLGG_PREVIEW_TAB] : []),
    ...(moneyRainLive ? [MONEYRAIN_TAB] : []),
    ...(theoremreachLive ? [THEOREMREACH_TAB] : []),
    ALL_TAB,
  ], [theoremreachLive, offerwallggPreview, offerwallggLive, moneyRainLive, oiiiAvailable]);
  const [selected, setSelected] = useState<ProviderKey>("surveys");
  const [hashReady, setHashReady] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const active = TABS.some((tab) => tab.key === selected) ? selected : "surveys";

  // Resolve deep links before mounting a provider; don't initialize CPX on #timewall.
  useEffect(() => {
    const onHash = () => setSelected(tabForHash(TABS, window.location.hash));
    onHash();
    setHashReady(true);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [TABS]);

  function select(key: ProviderKey) {
    const valid = TABS.some((t) => t.key === key) ? key : "surveys";
    setSelected(valid);
    const hash = TABS.find((t) => t.key === valid)?.hash ?? "#surveys";
    if (window.location.hash !== hash) {
      window.history.replaceState(null, "", hash);
    }
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const idx = TABS.findIndex((t) => t.key === active);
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

  const categories: Partial<Record<ProviderKey, { title: string; provider: string; icon: IconName; accent: string }>> = {
    surveys: { title: "Paid surveys", provider: "CPX Research", icon: "survey", accent: "bg-[#eee9ff] text-[#5236a5]" },
    oiii: { title: "Oiii Surveys", provider: oiiiPilot ? "Private test" : "More surveys", icon: "survey", accent: "bg-[#fff0df] text-[#ad4019]" },
    timewall: { title: "Quick tasks", provider: "TimeWall", icon: "clock", accent: "bg-[#ddf3ec] text-[#115f50]" },
    offerwallgg: { title: "Games & offers", provider: offerwallggLive ? "Offerwall.GG" : "Admin preview · No rewards", icon: "game", accent: "bg-[#ffe9df] text-[#913c21]" },
    moneyrain: { title: "Paid ads", provider: "MoneyRain", icon: "activity", accent: "bg-[#fff0cd] text-[#775007]" },
  };

  function renderTab(t: EarnTab) {
    const category = categories[t.key];
    const isActive = active === t.key;
    const navStyle = "min-w-0 border text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
    const selectionStyle = isActive ? "border-primary ring-1 ring-primary" : "border-current/15 hover:border-primary";
    return (
      <button
        key={t.key}
        type="button"
        ref={(el) => { tabRefs.current[TABS.indexOf(t)] = el; }}
        role="tab"
        id={`earn-tab-${t.key}`}
        aria-selected={isActive}
        aria-controls={`earn-panel-${t.key}`}
        tabIndex={isActive ? 0 : -1}
        onClick={() => select(t.key)}
        className={category
          ? `surface relative flex min-h-[86px] flex-col gap-2 rounded-2xl p-3 md:flex-row md:items-center ${navStyle} ${selectionStyle}`
          : `surface min-h-[44px] rounded-xl px-3 py-1 text-sm ${navStyle} ${selectionStyle}`}
      >
        {category ? <>
          <span aria-hidden="true" className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${category.accent}`}>{t.key === "oiii" ? <Flame size={19} /> : <Icon name={category.icon} size={19} />}</span>
          <span className="min-w-0"><strong className="block text-sm leading-tight">{category.title}</strong><small className="muted mt-1 block text-xs">{category.provider}</small></span>
        </> : t.label}
      </button>
    );
  }

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Earning opportunities" onKeyDown={onKeyDown} className="space-y-3">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {TABS.filter((tab) => categories[tab.key]).map(renderTab)}
        </div>
        <div className="flex flex-wrap gap-2">
          {TABS.filter((tab) => !categories[tab.key]).map(renderTab)}
        </div>
      </div>

      <div
        role="tabpanel"
        id={`earn-panel-${active}`}
        aria-labelledby={`earn-tab-${active}`}
        tabIndex={-1}
      >
        {!hashReady ? <p role="status" className="muted">Loading earning opportunities…</p> : active === "all" ? (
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
        ) : (active === "surveys" || (active === "oiii" && oiiiAvailable)) ? (
          <section aria-label="Surveys" className="space-y-4">
            <div className="section-title">
              <div>
                <h2>Paid surveys</h2>
                <p>Complete surveys matched to your profile and earn rewards.</p>
              </div>
            </div>
            <div className={oiiiAvailable ? "grid min-w-0 items-start gap-4 xl:grid-cols-2" : ""}>
              <section aria-label="CPX Research" className={active === "oiii" ? "hidden min-w-0 space-y-3 xl:block" : "min-w-0 space-y-3"}>
                {oiiiAvailable && <h3 className="text-base font-semibold">CPX Research</h3>}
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
              {oiiiAvailable && (
                <section aria-label="Oiii Surveys" className={active === "surveys" ? "hidden min-w-0 space-y-3 xl:block" : "min-w-0 space-y-3"}>
                  <div className="surface rounded-2xl border border-primary/30 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Flame aria-hidden="true" size={20} className="shrink-0 text-orange-600 dark:text-orange-400" />
                      <h3 className="text-base font-semibold">Oiii Surveys</h3>
                      {oiiiPilot && <Badge>Private test</Badge>}
                    </div>
                    <p className="muted mt-2 text-sm">More surveys, separate from the direct TimeWall tab. Verified rewards are reviewed before they enter your balance.</p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      {!showOiii && <button type="button" className="btn btn-primary" onClick={() => setShowOiii(true)}>Show Oiii surveys</button>}
                      <a className="text-link inline-flex min-h-[44px] items-center gap-2 text-sm" href={oiiiLaunch} target="_blank" rel="noopener noreferrer">Open in a new tab <Icon name="external" size={16} /></a>
                    </div>
                  </div>
                  {showOiii && <iframe title="Oiii survey wall"
                    className={oiiiPilot ? "block h-[950px] w-full rounded-2xl border" : "block h-[800px] w-full rounded-2xl border"}
                    src={oiiiPilot ? oiiiLaunch + "?embed=1" : oiiiLaunch} loading="lazy"
                    referrerPolicy={oiiiPilot ? "same-origin" : "no-referrer"}
                    sandbox={oiiiPilot ? undefined : "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"} />}
                </section>
              )}
            </div>
          </section>
        ) : active === "theoremreach" ? (
          <section aria-label="TheoremReach" className="space-y-4">
            <div className="section-title">
              <div>
                <h2>TheoremReach</h2>
                <p>Complete surveys matched to your profile and earn rewards.</p>
              </div>
            </div>
            <TheoremreachWall />
          </section>
        ) : active === "offerwallgg" ? (
          <section aria-label={offerwallggLive ? "Offerwall.GG" : "Offerwall.GG Preview"} className="space-y-4">
            <div className="section-title"><div><h2>{offerwallggLive ? "Offerwall.GG" : "Offerwall.GG Preview"}</h2><p>{offerwallggLive ? "Earn from surveys, offers, games, and short ads. Ad rewards below 1¢ add up until a whole cent moves to your balance." : "Admin preview only. No rewards are credited."}</p></div></div>
            <OfferwallggPreview />
          </section>
        ) : active === "moneyrain" && moneyRainLive ? (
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
        ) : active === "timewall" ? (
          <section aria-label="TimeWall" className="space-y-4">
            <div className="section-title">
              <div>
                <h2>Quick tasks with TimeWall</h2>
                <p>Surveys, tasks, games and more. Availability varies by location and eligibility.</p>
              </div>
            </div>
            <TimewallWall />
          </section>
        ) : null}
      </div>

      {TABS.filter((tab) => tab.key !== active).map((tab) => (
        <div key={tab.key} role="tabpanel" id={`earn-panel-${tab.key}`} aria-labelledby={`earn-tab-${tab.key}`} hidden />
      ))}

      {hashReady && active !== "all" && <section className="partner-section">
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
