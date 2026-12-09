"use client";
import { useState } from "react";
import { DEFAULT_RULES, type Rules, dollars } from "@/lib/rewards/model";
import { INTRO_TERMS } from "@/lib/rewards/launch";
import type { AdminSnapshot } from "./admin-view";
import styles from "./rewards.module.css";
export function LaunchAdmin({
  data,
  selection,
  busy,
  run,
}: {
  data: AdminSnapshot;
  selection: string[];
  busy: boolean;
  run: (action: string, body?: object) => Promise<unknown>;
}) {
  const [intro, setIntro] = useState<Rules>({
      ...DEFAULT_RULES,
      enabled: true,
      milestone_cents: 500,
      user_cap: 1,
      terms: INTRO_TERMS,
    }),
    [regular, setRegular] = useState<Rules>({
      ...DEFAULT_RULES,
      enabled: true,
    }),
    [confirmation, setConfirmation] = useState("");
  const l = data.launch;
  return (
    <section className={styles.progress} style={{ margin: "30px 0" }}>
      <div>
        <span className={styles.kicker}>ONE WEEKEND. A NEW TRADITION.</span>
        <h2>Grand Opening Weekend</h2>
        <p>
          December 11, 2026 00:00 → December 14 00:00 exclusive, Europe/Prague.
          $5 / one introductory gift. Regular $10 weeks begin automatically on
          Monday.
        </p>
        <p>
          Preparation saves immutable rules; it does not approve the launch.
          Import licensed GLOBAL keys below, reserve separate stock for both
          periods, and hold replacement stock. Reconciliation and manual release
          stay required.
        </p>
        <p>
          {l?.approved_at
            ? "Administrator approval recorded. Global feature flags and stock still gate publication."
            : "Not approved for publication."}{" "}
          {data.launch_backups ?? 0} held replacement keys.
        </p>
        {l &&
          data.periods
            .filter((p) => [l.intro_id, l.regular_id].includes(p.id))
            .map((p) => (
              <p key={p.id}>
                <strong>
                  {p.id === l.intro_id
                    ? "Introductory weekend"
                    : "First regular week"}
                </strong>
                <br />
                {p.remaining_places} funded places remaining /{" "}
                {p.settings.capacity} capacity · {dollars(p.funded_cost_cents)}{" "}
                reserved / {dollars(p.settings.budget_cents)} budget
              </p>
            ))}
      </div>
      <div>
        {!l ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run("admin_launch_setup", { intro, regular });
            }}
          >
            {[
              { name: "Weekend", rules: intro, set: setIntro },
              { name: "Regular week", rules: regular, set: setRegular },
            ].map((group) => (
              <fieldset key={group.name}>
                <legend>{group.name}</legend>
                {(
                  [
                    "capacity",
                    "budget_cents",
                    ...(group.name === "Regular week" ? ["user_cap"] : []),
                  ] as (keyof Rules)[]
                ).map((key) => (
                  <label key={key}>
                    {key === "capacity"
                      ? "Maximum participants"
                      : key === "user_cap"
                        ? "Maximum games per member"
                        : "Budget, including replacement buffer (USD cents)"}
                    <input
                      required
                      type="number"
                      min={key === "budget_cents" ? 0 : 1}
                      max={
                        key === "user_cap"
                          ? 20
                          : key === "capacity"
                            ? 10000
                            : 100000000
                      }
                      step="1"
                      value={Number(group.rules[key])}
                      onChange={(e) =>
                        group.set((r) => ({
                          ...r,
                          [key]: e.target.valueAsNumber,
                          ...(key === "user_cap"
                            ? {
                                terms: r.terms.replace(
                                  /up to \d+ games/i,
                                  `up to ${e.target.valueAsNumber} games`,
                                ),
                              }
                            : {}),
                        }))
                      }
                    />
                  </label>
                ))}
                <fieldset>
                  <legend>
                    Eligible providers · existing integrations unchanged
                  </legend>
                  {DEFAULT_RULES.providers.map((provider) => (
                    <label className={styles.check} key={provider}>
                      <input
                        type="checkbox"
                        checked={group.rules.providers.includes(provider)}
                        onChange={(e) =>
                          group.set((r) => ({
                            ...r,
                            providers: e.target.checked
                              ? [...r.providers, provider]
                              : r.providers.filter((p) => p !== provider),
                          }))
                        }
                      />
                      {provider}
                    </label>
                  ))}
                </fieldset>
                <label>
                  Published terms
                  <textarea
                    required
                    minLength={40}
                    maxLength={4000}
                    value={group.rules.terms}
                    onChange={(e) =>
                      group.set((r) => ({ ...r, terms: e.target.value }))
                    }
                  />
                </label>
              </fieldset>
            ))}
            <button disabled={busy}>
              Prepare two campaigns · no activation
            </button>
          </form>
        ) : (
          <>
            <p>
              Select available keys in the inventory below, then choose their
              purpose. Never use calendar-week funding for the Friday campaign.
            </p>
            <div className={styles.actions}>
              <button
                disabled={busy || !selection.length}
                onClick={() =>
                  void run("admin_launch_fund", {
                    period: l.intro_id,
                    ids: selection,
                  })
                }
              >
                Fund weekend ({selection.length})
              </button>
              <button
                disabled={busy || !selection.length}
                onClick={() =>
                  void run("admin_launch_fund", {
                    period: l.regular_id,
                    ids: selection,
                  })
                }
              >
                Fund regular week ({selection.length})
              </button>
              <button
                disabled={busy || !selection.length}
                onClick={() =>
                  void run("admin_launch_backups", { ids: selection })
                }
              >
                Hold as replacement stock ({selection.length})
              </button>
            </div>
            <p>
              Approval requires the full configured capacity in both periods,
              dedicated GLOBAL replacements, and enough budget in each period to
              cover the replacement reserve. Verify supplier distribution rights
              and authorized smoke tests first.
            </p>
            <label>
              Explicit administrator approval
              <input
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
                placeholder="APPROVE FUNDED GRAND OPENING"
                autoComplete="off"
              />
            </label>
            <button
              disabled={
                busy ||
                confirmation !== "APPROVE FUNDED GRAND OPENING" ||
                (!!l.approved_at && !data.paused)
              }
              onClick={() => void run("admin_launch_approve", { confirmation })}
            >
              Approve funded campaign & publication
            </button>
          </>
        )}
      </div>
    </section>
  );
}
