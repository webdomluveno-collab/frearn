"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Icon } from "@/components/fx/icon";
import { TelegramLink } from "@/components/community";
import {
  dollars,
  milestoneState,
  type RewardSummary,
  type Game,
  type Entry,
} from "@/lib/rewards/model";
import { LaunchBanner } from "./launch-banner";
import { Gift } from "./gift";
import styles from "./rewards.module.css";
export async function rewardRequest(action: string, data: unknown = {}) {
  const response = await fetch("/api/rewards", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...(data as object) }),
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok) {
    const friendly: Record<string, string> = {
      awaiting_stock:
        "Your game is being prepared. Your earned reward is saved; please check back soon.",
      awaiting_reconciliation:
        "We’re checking your eligible earnings. Your earned reward stays yours.",
      awaiting_release:
        "Your reward is being verified. Please check back soon.",
      campaign_paused:
        "New participation is taking a short break. Your earned rewards stay yours.",
    };
    throw new Error(
      friendly[result.error] ??
        result.error?.replaceAll("_", " ") ??
        "Please try again.",
    );
  }
  return result;
}
function Clock({
  end,
  serverTime,
  onEnd,
}: {
  end: string;
  serverTime: string;
  onEnd: () => void;
}) {
  const [remaining, setRemaining] = useState(
    Math.max(0, Date.parse(end) - Date.parse(serverTime)),
  );
  const onEndRef = useRef(onEnd);
  onEndRef.current = onEnd;
  useEffect(() => {
    const initial = Date.parse(serverTime),
      started = performance.now();
    let finished = false;
    const update = () => {
      const left = Math.max(
        0,
        Date.parse(end) - initial - (performance.now() - started),
      );
      setRemaining(left);
      if (!left && !finished) {
        finished = true;
        onEndRef.current();
      }
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [end, serverTime]);
  const seconds = Math.floor(remaining / 1000);
  return (
    <div className={styles.clock} aria-label="Time until the next challenge">
      {[
        [Math.floor(seconds / 86400), "days"],
        [Math.floor(seconds / 3600) % 24, "hours"],
        [Math.floor(seconds / 60) % 60, "minutes"],
        [seconds % 60, "seconds"],
      ].map(([n, label]) => (
        <span key={label}>
          <b>{String(n).padStart(2, "0")}</b>
          <small>{label}</small>
        </span>
      ))}
    </div>
  );
}
function CollectionItem({
  game,
  onReport,
  preview = false,
}: {
  game: Game;
  preview?: boolean;
  onReport: () => void;
}) {
  const [key, setKey] = useState(""),
    [note, setNote] = useState(""),
    [reporting, setReporting] = useState(false),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!key) return;
    const hide = () => setKey("");
    const timer = setTimeout(hide, 30000);
    window.addEventListener("blur", hide);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("blur", hide);
    };
  }, [key]);
  async function reveal() {
    if (preview) {
      setMessage("No activation keys exist in this isolated preview.");
      return;
    }
    setBusy(true);
    try {
      const result = await rewardRequest("reveal", { id: game.id });
      setKey(result.key);
      setMessage("Key visible for 30 seconds. Keep it private.");
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className={styles.game}>
      <div className={styles.gameArt}>
        {game.artwork ? (
          <Image
            src={game.artwork}
            alt=""
            width={460}
            height={215}
            unoptimized
          />
        ) : (
          <>
            <Icon name="game" size={48} />
            <span>YOUR NEXT ADVENTURE</span>
          </>
        )}
      </div>
      <div className={styles.gameBody}>
        <span className={styles.kicker}>
          {game.region === "GLOBAL"
            ? "Global activation"
            : `${game.region} activation only`}
        </span>
        <h3>{game.title}</h3>
        <p>
          Week of{" "}
          {new Date(game.week).toLocaleDateString("en-GB", {
            timeZone: "Europe/Prague",
          })}{" "}
          · {dollars(game.milestone)} milestone
        </p>
        <p>Claimed {new Date(game.claimed).toLocaleDateString("en-GB")}</p>
        {game.disputed && (
          <p role="status">
            Under administrative review. Your cash balance is unaffected.
          </p>
        )}
        {game.appId && (
          <a
            href={`https://store.steampowered.com/app/${game.appId}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            View on Steam ↗
          </a>
        )}
        <p>{game.instructions}</p>
        <div className={styles.actions}>
          <button
            disabled={busy}
            onClick={() => (key ? setKey("") : void reveal())}
          >
            {key ? "Hide key" : "Reveal key"}
          </button>
          {key && (
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(key);
                  setMessage("Key copied.");
                } catch {
                  setMessage("Select and copy the key manually.");
                }
              }}
            >
              Copy key
            </button>
          )}
        </div>
        {key && (
          <code className={styles.secret} data-private>
            {key}
          </code>
        )}
        <p role="status">{message}</p>
        {game.reported ? (
          <small>Reported · an administrator will review your key.</small>
        ) : (
          <>
            <button
              className={styles.textButton}
              onClick={() => setReporting(!reporting)}
            >
              Report a problem
            </button>
            {reporting && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (preview) {
                    setMessage(
                      "Reports are disabled in this isolated preview.",
                    );
                    return;
                  }
                  setBusy(true);
                  try {
                    await rewardRequest("report", { id: game.id, note });
                    setMessage("Report saved. Please keep this key private.");
                    onReport();
                  } catch (err) {
                    setMessage((err as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <label>
                  What happened? Please do not include your key.
                  <textarea
                    required
                    minLength={10}
                    maxLength={1000}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </label>
                <button disabled={busy}>Send report</button>
              </form>
            )}
          </>
        )}
      </div>
    </article>
  );
}
export function RewardsView({
  initial,
  preview = false,
}: {
  initial: RewardSummary;
  preview?: boolean;
}) {
  const [data, setData] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [tab, setTab] = useState("This week"),
    [opening, setOpening] = useState<Game | null>(null),
    [revealed, setRevealed] = useState(false),
    [accepted, setAccepted] = useState(false);
  const [goalName, setGoalName] = useState(""),
    [goalTarget, setGoalTarget] = useState("100.00"),
    [goalIcon, setGoalIcon] = useState("game");
  const [publicName, setPublicName] = useState(data.member.public_name),
    [optIn, setOptIn] = useState(data.member.leaderboard);
  const closeRef = useRef<HTMLButtonElement>(null),
    openerRef = useRef<HTMLElement | null>(null);
  const period = data.period,
    entry = data.entries.find((e) => e.period_id === period?.id),
    rules = period?.settings ?? data.entries[0]?.settings;
  async function refresh() {
    if (preview) return;
    try {
      const r = await fetch("/api/rewards", { cache: "no-store" });
      if (!r.ok)
        throw new Error("Rewards could not refresh. Try again shortly.");
      setData(await r.json());
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    if (preview) return;
    const timer = setInterval(() => void refresh(), 60000);
    const visible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [preview]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!opening) return;
    closeRef.current?.focus();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const timer = setTimeout(() => setRevealed(true), reduce ? 0 : 1500);
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = previous;
      openerRef.current?.focus();
    };
  }, [opening]);
  async function act(action: string, body: unknown = {}) {
    if (preview) {
      if (action === "claim" && data.collection[0]) {
        openerRef.current = document.activeElement as HTMLElement;
        setRevealed(false);
        setOpening({
          ...data.collection[0],
          title: "Your next adventure · synthetic preview",
        });
      } else
        setError(
          "Isolated preview: no account, inventory or financial operations.",
        );
      return;
    }
    setBusy(true);
    setError("");
    try {
      const r = await rewardRequest(action, body);
      if (action === "claim") {
        const response = await fetch("/api/rewards", { cache: "no-store" });
        if (!response.ok)
          throw new Error("Assigned reward is saved. Refresh your collection.");
        const fresh: RewardSummary = await response.json();
        setData(fresh);
        const game = fresh.collection.find((g) => g.id === r.allocation);
        if (game) {
          openerRef.current = document.activeElement as HTMLElement;
          setRevealed(false);
          setOpening(game);
        }
      } else setData(r);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function journey(e: Entry) {
    return (
      <ol
        className={styles.journey}
        tabIndex={0}
        aria-label="Reward milestones"
      >
        {Array.from(
          { length: Math.min(e.settings.user_cap, 8) },
          (_, i) => i + 1,
        )
          .concat(
            e.entitlements
              .filter((t) => t.milestone > 8)
              .map((t) => t.milestone),
          )
          .map((n) => {
            const i = n - 1,
              state = milestoneState(e, n, data.blocked),
              t = e.entitlements.find((t) => t.milestone === n);
            return (
              <li key={n} data-state={state}>
                <span className={styles.step}>0{n}</span>
                <Gift small className={styles.miniGift} />
                <h3>{dollars(n * e.settings.milestone_cents)}</h3>
                <span className={styles.state}>{state}</span>
                {state === "Ready to claim" && (
                  <button
                    disabled={busy}
                    onClick={() => void act("claim", { id: t?.id })}
                  >
                    Open my gift ↗
                  </button>
                )}
              </li>
            );
          })}
        {e.settings.user_cap > 8 && (
          <li className={styles.more}>
            Up to {e.settings.user_cap} milestones. All unlocked gifts are
            listed below.
          </li>
        )}
      </ol>
    );
  }
  const advertised =
    !!entry ||
    !!(
      period &&
      !period.paused &&
      (period.accepting ?? (period.seats ?? 0) > 0)
    );
  const confirmed = entry?.confirmed_cents ?? 0,
    interval = rules?.milestone_cents ?? 1000,
    max = rules?.user_cap ?? 0;
  return (
    <div className={styles.root}>
      {preview && (
        <p className={styles.notice}>
          ISOLATED STAGING PREVIEW · Synthetic data · No live services
        </p>
      )}
      {data.launch && (
        <LaunchBanner
          campaign={data.launch}
          heading="h1"
          compact
          onBoundary={() => void refresh()}
        />
      )}
      {!data.launch && (
        <header className={styles.hero}>
          <div>
            <span className={styles.kicker}>FREEARN WEEKLY REWARDS</span>
            <h1>
              A new week.
              <br />
              <em>New rewards.</em>
            </h1>
            <p>
              {rules && advertised ? (
                <>
                  Reach {dollars(interval)} in verified weekly earnings and
                  unlock a mystery Steam game. Keep your earnings. Enjoy
                  something extra.
                </>
              ) : (
                "A little extra, thoughtfully earned. Your collection and previously unlocked gifts stay yours while the next campaign gets ready."
              )}
            </p>
            <div className={styles.tags}>
              <span>
                <Icon name="check" size={15} /> Always free
              </span>
              <span>
                <Icon name="wallet" size={15} /> Keep your balance
              </span>
              <span>
                <Icon name="gift" size={15} /> Every gift has a game
              </span>
            </div>
          </div>
          <div className={styles.heroArt}>
            <span className={styles.orbit}>SOMETHING GOOD, JUST FOR YOU</span>
            <Gift className={styles.heroGift} />
            <span className={styles.artLabel}>YOUR EARNINGS UNLOCK MORE ✦</span>
          </div>
        </header>
      )}
      <div className={styles.weekBar}>
        <div>
          <span className={styles.kicker}>
            {period ? "NEXT CHALLENGE BEGINS" : "BETWEEN CHALLENGES"}
          </span>
          <p>
            {period
              ? `Monday, 00:00 · ${period.settings.timezone}`
              : "Previously earned gifts do not expire."}
          </p>
        </div>
        {period && (
          <Clock
            end={period.end}
            serverTime={data.serverTime}
            onEnd={() => void refresh()}
          />
        )}
      </div>
      <nav className={styles.tabs} aria-label="Rewards sections">
        {["This week", "My collection", "Weekly history", "Personal goals"].map(
          (label) => (
            <button
              key={label}
              aria-current={tab === label ? "page" : undefined}
              onClick={() => setTab(label)}
            >
              {label}
              {label === "My collection" && ` (${data.collection.length})`}
            </button>
          ),
        )}
      </nav>
      {error && (
        <div className={styles.notice} role="status">
          {error}
          <button onClick={() => void refresh()}>Refresh</button>
        </div>
      )}
      {tab === "This week" && (
        <>
          {data.blocked && (
            <p className={styles.notice}>
              Your rewards account needs review before you can join or claim.
              Your collection remains accessible.{" "}
              <Link href="/contact">Contact support</Link>.
            </p>
          )}
          {!entry && (
            <section className={styles.enroll}>
              <div>
                <span className={styles.kicker}>YOUR PLACE AT THE TABLE</span>
                <h2>
                  {period &&
                  !period.paused &&
                  (period.accepting ?? (period.seats ?? 0) > 0)
                    ? "A game for every milestone."
                    : "The next good thing is on its way."}
                </h2>
                <p>
                  {period && !period.paused
                    ? "Reach your earning milestone and unlock a mystery Steam game. Your normal earnings stay yours."
                    : "New enrollment is paused. Existing unlocked rewards remain available."}
                </p>
              </div>
              {period &&
                !period.paused &&
                (period.accepting ?? (period.seats ?? 0) > 0) &&
                !data.blocked && (
                  <div>
                    <label className={styles.check}>
                      <input
                        type="checkbox"
                        checked={accepted}
                        onChange={(e) => setAccepted(e.target.checked)}
                      />{" "}
                      I have read and accept this week’s terms below.
                    </label>
                    <button
                      disabled={busy || !accepted}
                      onClick={() => void act("join", { terms: rules?.terms })}
                    >
                      Join this week <span aria-hidden>↗</span>
                    </button>
                  </div>
                )}
            </section>
          )}
          {entry && (
            <>
              <section className={styles.progress}>
                <div>
                  <span className={styles.kicker}>YOUR VERIFIED WEEK</span>
                  <div className={styles.amount}>
                    {dollars(confirmed)}
                    <small>of {dollars(interval * max)} rewarded</small>
                  </div>
                  <progress
                    max={interval * max}
                    value={Math.min(confirmed, interval * max)}
                    aria-label="Weekly verified earning progress"
                  />
                  <p>
                    {confirmed >= interval * max
                      ? "All weekly milestones reached. Keep earning at your own pace."
                      : `${dollars(interval - (confirmed % interval))} to your next free game.`}
                  </p>
                </div>
                <dl>
                  <div>
                    <dt>Unlocked</dt>
                    <dd>{entry.entitlements.length}</dd>
                  </div>
                  <div>
                    <dt>Unclaimed</dt>
                    <dd>
                      {entry.entitlements.filter((e) => !e.claimed).length}
                    </dd>
                  </div>
                  <div>
                    <dt>Pending verification</dt>
                    <dd>{dollars(entry.pending_cents)}</dd>
                  </div>
                  <div>
                    <dt>Awaiting approval</dt>
                    <dd>
                      {
                        entry.entitlements.filter(
                          (t) =>
                            milestoneState(entry, t.milestone, data.blocked) ===
                            "Being verified",
                        ).length
                      }
                    </dd>
                  </div>
                </dl>
              </section>
              <div className={styles.sectionTitle}>
                <h2>Your reward journey</h2>
                <span>Same thoughtful surprise. Every step.</span>
              </div>
              {journey(entry)}
            </>
          )}
          <div className={styles.lowerGrid}>
            <section className={styles.pool}>
              <span className={styles.kicker}>
                A LITTLE MYSTERY. FULL TRANSPARENCY.
              </span>
              <h2>A real game in every gift.</h2>
              <p>
                Your mystery game is prepared after eligibility verification. We
                avoid duplicate titles where possible. No paid openings, rarity
                tiers or rerolls.
              </p>
              <details>
                <summary>Explore this week’s game pool</summary>
                {data.pool.length ? (
                  <ul>
                    {data.pool.map((g, i) => (
                      <li key={i}>
                        {g.title} <small>· {g.region}</small>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>
                    New adventures are being prepared. Your earned gifts remain
                    available.
                  </p>
                )}
              </details>
              <p>
                Check regional restrictions before joining. No additional
                leaderboard prizes.
              </p>
            </section>
            <section className={styles.leaderboard}>
              <span className={styles.kicker}>GOOD COMPANY</span>
              <h2>A week well spent.</h2>
              {rules?.leaderboard ? (
                <>
                  <p>
                    Optional public rankings. A little company, never a
                    competition for prizes.
                  </p>
                  <ol>
                    {data.leaderboard.map((row) => (
                      <li key={row.rank} data-you={row.you}>
                        <b>{row.rank.toString().padStart(2, "0")}</b>
                        <span>
                          {row.name}
                          {row.you ? " · you" : ""}
                          <small>{row.milestones} milestones</small>
                        </span>
                        <strong>{dollars(row.cents)}</strong>
                      </li>
                    ))}
                  </ol>
                  {!data.leaderboard.length && (
                    <p>No members have opted in yet.</p>
                  )}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void act("member", {
                        name: publicName,
                        leaderboard: optIn,
                      });
                    }}
                  >
                    <label>
                      Public nickname
                      <input
                        value={publicName}
                        onChange={(e) => setPublicName(e.target.value)}
                        required
                        pattern="[A-Za-z0-9 _\-]{3,24}"
                        minLength={3}
                        maxLength={24}
                      />
                    </label>
                    <label className={styles.check}>
                      <input
                        type="checkbox"
                        checked={optIn}
                        onChange={(e) => setOptIn(e.target.checked)}
                      />{" "}
                      Show me on the leaderboard
                    </label>
                    <button disabled={busy}>Save privacy preference</button>
                  </form>
                </>
              ) : (
                <p>
                  The leaderboard is off. Your milestone rewards work
                  independently.
                </p>
              )}
            </section>
          </div>
          <details className={styles.terms}>
            <summary>This week’s terms & how verification works</summary>
            <p>{rules?.terms ?? "No active campaign."}</p>
            <p>
              Only eligible, verified provider earnings count. Pending credits
              wait for verification. Withdrawals never reduce progress.
              Reversals can require review without debiting your cash.
            </p>
            <p>
              Attribution uses the original server ledger recording time. A late
              confirmation keeps that week; an event first recorded later
              belongs to its recording week. The week follows local calendar
              time, including daylight saving changes.
            </p>
            <p>
              Your reward is saved while we check the details.{" "}
              {rules?.require_settlement
                ? "We’re verifying your eligible earnings. Your earned reward stays yours."
                : "We’ll let you know when your gift is ready."}{" "}
              Unlocked gifts never expire.
            </p>
          </details>
        </>
      )}
      {tab === "My collection" && (
        <section>
          <div className={styles.sectionTitle}>
            <h2>Yours to discover.</h2>
            <span>Every week. All together.</span>
          </div>
          {data.collection.length ? (
            <div className={styles.collection}>
              {data.collection.map((game) => (
                <CollectionItem
                  key={game.id}
                  game={game}
                  preview={preview}
                  onReport={() => void refresh()}
                />
              ))}
            </div>
          ) : (
            <div className={styles.empty}>
              <Gift small />
              <h3>Your next adventure belongs here.</h3>
              <p>
                Claim your first milestone gift and it will stay in your
                collection.
              </p>
            </div>
          )}
        </section>
      )}
      {tab === "Weekly history" && (
        <section>
          <div className={styles.sectionTitle}>
            <h2>Good weeks, remembered.</h2>
            <span>Nothing disappears at rollover.</span>
          </div>
          {data.entries.length ? (
            data.entries.map((e) => (
              <details key={e.id} className={styles.history}>
                <summary>
                  <span>
                    {new Date(e.start).toLocaleDateString("en-GB")} —{" "}
                    {new Date(e.end).toLocaleDateString("en-GB")}{" "}
                    <small>{e.settings.timezone} · end exclusive</small>
                  </span>
                  <b>{dollars(e.confirmed_cents)}</b>
                  <span>
                    {e.entitlements.length} unlocked ·{" "}
                    {e.entitlements.filter((t) => t.claimed).length} claimed ·{" "}
                    {e.entitlements.filter((t) => !t.claimed).length} unclaimed
                  </span>
                </summary>
                {journey(e)}
                {e.settings.leaderboard && (
                  <div className={styles.leaderboard}>
                    <h3>Archived weekly leaderboard</h3>
                    <ol>
                      {data.boards
                        ?.find((b) => b.period === e.period_id)
                        ?.rows.map((row) => (
                          <li key={row.rank}>
                            <b>{row.rank}</b>
                            <span>{row.name}</span>
                            <strong>{dollars(row.cents)}</strong>
                          </li>
                        ))}
                    </ol>
                    <p>
                      Privacy choices and verified late confirmations also apply
                      to historical rankings.
                    </p>
                  </div>
                )}
              </details>
            ))
          ) : (
            <p>
              Your challenge history starts when you join a weekly challenge.
            </p>
          )}
        </section>
      )}
      {tab === "Personal goals" && (
        <section>
          <div className={styles.sectionTitle}>
            <h2>Something to look forward to.</h2>
            <span>Your pace. Your personal goal.</span>
          </div>
          <p>
            Goals carry on across weeks. They are personal trackers and do not
            unlock additional official rewards.
          </p>
          <div className={styles.goals}>
            {data.goals.map((goal) => (
              <article key={goal.id}>
                <Icon name={goal.icon} />
                <h3>{goal.name}</h3>
                <p>
                  {dollars(goal.progress)} / {dollars(goal.target_cents)}
                </p>
                <progress
                  value={Math.min(goal.progress, goal.target_cents)}
                  max={goal.target_cents}
                  aria-label={`${goal.name} progress`}
                />
                <button
                  className={styles.textButton}
                  disabled={busy}
                  onClick={() => void act("archive_goal", { id: goal.id })}
                >
                  Archive goal
                </button>
              </article>
            ))}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parts = goalTarget.split(".");
                const cents =
                  Number(parts[0]) * 100 +
                  Number((parts[1] ?? "").padEnd(2, "0"));
                void act("goal", {
                  name: goalName,
                  target: cents,
                  icon: goalIcon,
                });
              }}
            >
              <h3>Make it yours.</h3>
              <label>
                Goal name
                <input
                  required
                  value={goalName}
                  maxLength={60}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="My next game"
                />
              </label>
              <label>
                Target in USD
                <input
                  required
                  inputMode="decimal"
                  pattern="[0-9]+(\.[0-9]{1,2})?"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                />
              </label>
              <label>
                Icon
                <select
                  value={goalIcon}
                  onChange={(e) => setGoalIcon(e.target.value)}
                >
                  {["game", "gift", "wallet", "leaf"].map((i) => (
                    <option key={i}>{i}</option>
                  ))}
                </select>
              </label>
              <button disabled={busy}>Create goal ↗</button>
            </form>
          </div>
        </section>
      )}
      <footer className={styles.footer}>
        <span>Make your free time more rewarding.</span>
        <TelegramLink>Share the good things on Telegram</TelegramLink>
      </footer>
      {opening && (
        <div
          className={styles.modalBackdrop}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setOpening(null);
            }
            if (e.key === "Tab") {
              e.preventDefault();
              closeRef.current?.focus();
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reward-reveal-title"
            className={styles.reveal}
            data-open={revealed}
          >
            <button
              ref={closeRef}
              onClick={() => {
                if (!revealed) setRevealed(true);
                else setOpening(null);
              }}
            >
              {revealed ? "Back to my collection" : "Skip animation"}
            </button>
            <span className={styles.kicker}>
              ALREADY SAVED IN YOUR COLLECTION
            </span>
            <Gift className={styles.openingGift} />
            <h2 id="reward-reveal-title">
              {revealed ? opening.title : "A little something for you."}
            </h2>
            {revealed && (
              <>
                <p>
                  Your next adventure is ready. Reveal your private activation
                  key in My collection.
                </p>
                {opening.artwork && (
                  <Image
                    src={opening.artwork}
                    alt={opening.title}
                    width={460}
                    height={215}
                    unoptimized
                  />
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
