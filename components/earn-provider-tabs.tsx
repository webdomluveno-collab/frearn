"use client";

import { Flame } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CpxSurveyWall } from "./cpx-survey-wall";
import { TheoremreachWall } from "./theoremreach-wall";
import { TimewallWall } from "./timewall-wall";
import { OfferwallggPreview } from "./offerwallgg-preview";
import { Badge } from "./fx/primitives";
import { Icon } from "./fx/icon";
import { ProviderTileContent, cpxTileStatus, type ProviderTileKey, type ProviderTileStatus } from "./fx/provider-tile";
import type { CpxTrafficStatus } from "@/lib/providers/cpx-availability";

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

function tabForHash(tabs: EarnTab[], hash: string, fallback: ProviderKey): ProviderKey {
  // The old empty AdGem tab is retired. Preserve existing #offers bookmarks.
  if (hash === "#offers") return tabs.some((t) => t.key === "offerwallgg") ? "offerwallgg" : "timewall";
  return tabs.find((t) => t.hash === hash)?.key ?? fallback;
}

/**
 * Earn provider selector. Accessible tablist (arrow-key navigation, roving
 * tabindex); only the selected provider's panel is mounted (CPX and the
 * admin-only Offerwall.GG preview use iframes; TimeWall opens in a new tab).
 * Defaults to CPX only when traffic is active, otherwise an available alternative.
 * The selection syncs to the URL hash so provider cards elsewhere can
 * deep-link to a tab without full-page navigation.
 *
 * TimeWall is live for all authenticated users: its wall URL is minted
 * server-side per session and opened in a new tab.
 */
export function EarnProviderTabs({ cpxLive, cpxStatus = cpxLive ? "active" : "unconfigured", timewallLive = true, theoremreachLive = false, offerwallggPreview = false, offerwallggLive = false, moneyRainLive = false, moneyRainPending = null, oiiiLive = false, oiiiPilot = false, oiiiLimited = false }: { cpxLive: boolean; cpxStatus?: CpxTrafficStatus; timewallLive?: boolean; theoremreachLive?: boolean; offerwallggPreview?: boolean; offerwallggLive?: boolean; moneyRainLive?: boolean; moneyRainPending?: {count:number;share:string} | null; oiiiLive?: boolean; oiiiPilot?: boolean; oiiiLimited?: boolean }) {
  // Technical configuration is not proof of traffic. Both signals are required.
  const cpxTrafficActive = cpxLive && cpxStatus === "active";
  const fallback: ProviderKey = cpxTrafficActive ? "surveys" : timewallLive ? "timewall" : oiiiLive || oiiiPilot || oiiiLimited ? "oiii" : offerwallggLive ? "offerwallgg" : theoremreachLive ? "theoremreach" : moneyRainLive ? "moneyrain" : "all";
  const oiiiConsent = oiiiPilot || oiiiLimited;
  const oiiiAvailable = oiiiLive || oiiiConsent;
  const oiiiLaunch = oiiiConsent ? "/api/providers/oiii/pilot" : "/api/providers/oiii/wall";
  const [showOiii, setShowOiii] = useState(false);
  const TABS = useMemo(() => [
    ...(cpxTrafficActive ? [BASE_TABS[0]] : timewallLive ? [BASE_TABS[1]] : []),
    ...(oiiiAvailable ? [OIII_TAB] : []),
    ...(cpxTrafficActive || !timewallLive ? [BASE_TABS[1]] : []),
    ...(!cpxTrafficActive ? [BASE_TABS[0]] : []),
    ...(offerwallggLive ? [OFFERWALLGG_LIVE_TAB] : offerwallggPreview ? [OFFERWALLGG_PREVIEW_TAB] : []),
    ...(moneyRainLive ? [MONEYRAIN_TAB] : []),
    ...(theoremreachLive ? [THEOREMREACH_TAB] : []),
    ALL_TAB,
  ], [cpxTrafficActive, timewallLive, theoremreachLive, offerwallggPreview, offerwallggLive, moneyRainLive, oiiiAvailable]);
  const [selected, setSelected] = useState<ProviderKey>(fallback);
  const [hashReady, setHashReady] = useState(false);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const active = TABS.some((tab) => tab.key === selected) ? selected : fallback;

  // Resolve deep links before mounting a provider; don't initialize CPX on #timewall.
  useEffect(() => {
    const onHash = () => setSelected(tabForHash(TABS, window.location.hash, fallback));
    onHash();
    setHashReady(true);
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [TABS, fallback]);

  function select(key: ProviderKey) {
    const valid = TABS.some((t) => t.key === key) ? key : fallback;
    setSelected(valid);
    const hash = TABS.find((t) => t.key === valid)?.hash ?? "#all";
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

  const tileStatus: Record<ProviderTileKey, ProviderTileStatus> = {
    surveys: cpxTileStatus(cpxStatus),
    timewall: timewallLive ? "explore" : "unavailable",
    oiii: "limited",
    offerwallgg: offerwallggLive ? "explore" : "preview",
    moneyrain: "explore",
    theoremreach: "explore",
  };

  function openProvider(key: Exclude<ProviderKey, "all">) {
    select(key);
    requestAnimationFrame(() => document.getElementById(`earn-panel-${key}`)?.focus());
  }

  function renderTab(t: EarnTab) {
    const isActive = active === t.key;
    return (
      <button key={t.key} type="button" ref={(el) => { tabRefs.current[TABS.indexOf(t)] = el; }}
        role="tab" id={`earn-tab-${t.key}`} aria-label={t.key === "surveys" ? "CPX Research" : t.label}
        aria-selected={isActive} aria-controls={`earn-panel-${t.key}`} tabIndex={isActive ? 0 : -1}
        onClick={() => select(t.key)}
        className={t.key === "all" ? "provider-all-tab" : "provider-tile"}>
        {t.key === "all" ? t.label : <ProviderTileContent provider={t.key} status={tileStatus[t.key]}
          title={t.key === "offerwallgg" && !offerwallggLive ? "Offerwall.GG Preview" : undefined} />}
      </button>
    );
  }

  return (
    <div className="space-y-4">
      {cpxStatus === "paused" && <div className="earn-provider-notice" role="status">
        <strong>CPX Research is temporarily paused.</strong>{" "}
        {timewallLive ? "Try TimeWall or explore other providers in the meantime." : "Check other available providers below."}
      </div>}
      <div role="tablist" aria-label="Earning opportunities" onKeyDown={onKeyDown} className="space-y-3">
        <div className="provider-tiles-grid">
          {TABS.filter((tab) => tab.key !== "all").map(renderTab)}
        </div>
        <div className="flex flex-wrap gap-2">
          {TABS.filter((tab) => tab.key === "all").map(renderTab)}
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
                  <ul className="provider-tiles-grid">
                    {available.map((key) => <li key={key} className="h-full">
                      <button type="button" className="provider-tile" onClick={() => openProvider(key)}>
                        <ProviderTileContent provider={key} status={tileStatus[key]}
                          title={key === "offerwallgg" && !offerwallggLive ? "Offerwall.GG Preview" : undefined} />
                      </button>
                    </li>)}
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
            {cpxTrafficActive ? (
              <CpxSurveyWall />
            ) : (
              <div className="surface muted-panel provider-unavailable">
                <span className="provider-state-symbol" aria-hidden="true"><Icon name="survey" size={30} /></span>
                <p>
                  <strong>{cpxStatus === "paused" ? "CPX Research is temporarily paused." : "CPX Research is not available right now."}</strong>
                </p>
                <p className="muted">
                  {cpxStatus === "paused"
                    ? "This survey provider is temporarily unavailable. Your balance and withdrawals remain available."
                    : "Survey availability varies by country and profile."}
                </p>
                <p>{timewallLive ? <button type="button" className="text-link" onClick={() => openProvider("timewall")}>Explore TimeWall</button>
                  : <button type="button" className="text-link" onClick={() => select("all")}>See other providers</button>}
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
                    </div>
                    <p className="muted mt-2 text-sm">More surveys to choose from. We review confirmed rewards before adding them to your balance.{oiiiLimited ? " Access is currently limited to the first five members who join; check eligibility in the launcher." : oiiiPilot ? " Access is limited to eligible members." : " Survey availability depends on your profile."}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      {!showOiii && <button type="button" className="btn btn-primary" onClick={() => setShowOiii(true)}>Show Oiii surveys</button>}
                      <a className="text-link inline-flex min-h-[44px] items-center gap-2 text-sm" href={oiiiLaunch} target="_blank" rel="noopener noreferrer" aria-label="Open Oiii Surveys">Open in a new tab <Icon name="external" size={16} /></a>
                    </div>
                  </div>
                  {showOiii && <iframe title="Oiii survey wall"
                    className={oiiiConsent ? "block h-[950px] w-full rounded-2xl border" : "block h-[800px] w-full rounded-2xl border"}
                    src={oiiiConsent ? oiiiLaunch + "?embed=1" : oiiiLaunch} loading="lazy"
                    referrerPolicy={oiiiConsent ? "same-origin" : "no-referrer"}
                    sandbox={oiiiConsent ? undefined : "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"} />}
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
            {timewallLive ? <TimewallWall /> : <div className="surface muted-panel provider-unavailable"><p><strong>TimeWall is not available right now.</strong></p><button type="button" className="text-link" onClick={() => select("all")}>See other providers</button></div>}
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
            <p>Provider access varies by account, country and device.</p>
          </div>
          <Badge>Provider access</Badge>
        </div>
        <div className="partner-list">
          <button onClick={() => select("surveys")}>
            <span className="partner-monogram">C</span>
            <span>
              <strong>Share your perspective</strong>
              <span>CPX Research · {cpxTrafficActive ? "Explore" : cpxStatus === "paused" ? "Temporarily paused" : "Unavailable"}</span>
            </span>
            <Icon name="external" size={17} />
          </button>
          {(offerwallggPreview || offerwallggLive) && (
            <button onClick={() => select("offerwallgg")}>
              <span className="partner-monogram">O</span>
              <span><strong>{offerwallggLive ? "Offerwall.GG" : "Offerwall.GG Preview"}</strong><span>{offerwallggLive ? "Explore opportunities" : "Admin-only · No rewards"}</span></span>
              <Icon name="external" size={17} />
            </button>
          )}
          <button onClick={() => select("timewall")}>
            <span className="partner-monogram">T</span>
            <span>
              <strong>Do tasks and more</strong>
              <span>TimeWall · {timewallLive ? "Open in a new tab" : "Unavailable"}</span>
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
