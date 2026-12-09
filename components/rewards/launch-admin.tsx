"use client";
import { useState } from "react";
import { DEFAULT_RULES, type Rules, dollars } from "@/lib/rewards/model";
import { INTRO_TERMS } from "@/lib/rewards/launch";
import type { AdminSnapshot } from "./admin-view";
import styles from "./rewards.module.css";
export function LaunchAdmin({
  data,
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
      fulfillment_model: "flexible",
      enabled: true,
      milestone_cents: 500,
      user_cap: 1,
      terms: INTRO_TERMS,
    }),
    [regular, setRegular] = useState<Rules>({
      ...DEFAULT_RULES,
      fulfillment_model: "flexible",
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
          No key reservation at enrollment. Import legitimate keys into the
          shared inventory below. Financial verification and manual release
          remain required. Accepted members’ full weekly allowance is
          underwritten privately, including late confirmations; no fixed
          participant count is used. Raise the budget at any time to admit more
          members.
        </p>
        <p>
          {l?.approved_at
            ? "Administrator approval recorded. The server feature flag still gates publication."
            : "Not approved for publication."}
        </p>
        <p>
          Fulfillment order: persisted entitlement recognition time, enrollment
          time, milestone, then entitlement ID. Only financially approved,
          eligible rewards are matched; incompatible regions are skipped. Once
          prepared, a key stays with that entitlement until claimed. Pauses
          never revoke earned rewards.
        </p>
        {data.fulfillment && (
          <div className={styles.notice}>
            <h3>Campaign fulfillment · all periods</h3>
            <p>
              {data.fulfillment.participants} participants ·{" "}
              {data.fulfillment.completed_intro} members completed $5 ·{" "}
              {data.fulfillment.entitlements} total reward entitlements
            </p>
            <p>
              {data.fulfillment.available_keys} available keys ·{" "}
              {data.fulfillment.outstanding} outstanding rewards ·{" "}
              <strong>
                {data.fulfillment.additional_keys} additional compatible keys
                required
              </strong>
            </p>
            <p>
              Estimated replenishment cost{" "}
              {dollars(data.fulfillment.replenishment_cost_cents)} · Expenditure{" "}
              {dollars(data.fulfillment.expenditure_cents)} · Outstanding earned
              liability {dollars(data.fulfillment.outstanding_liability_cents)}
            </p>
            <p>
              Approved underwriting {dollars(data.fulfillment.committed_cents)}{" "}
              / {dollars(data.fulfillment.budget_cents)}. Includes accepted
              members’ unearned allowance and replacement overruns.
            </p>
            {(data.fulfillment.additional_keys > 0 ||
              data.fulfillment.available_keys < 5) && (
              <strong role="status">
                Low stock — replenish inventory. Earned entitlements remain
                valid.
              </strong>
            )}
          </div>
        )}
        {data.flexible?.map((f) => (
          <div key={f.period_id} className={styles.notice}>
            <h3>
              {f.period_id === l?.intro_id ? "Weekend" : "Weekly challenge"} ·{" "}
              {new Date(f.starts_at).toLocaleDateString()}
            </h3>
            <p>
              {f.participants} participants · {f.completed_intro} members
              reached $5 · {f.entitlements} earned entitlements
            </p>
            <p>
              {f.available_keys} shared available keys · {f.outstanding}{" "}
              outstanding rewards ·{" "}
              <strong>{f.additional_keys} additional keys required</strong>
            </p>
            <p>
              Estimated replenishment:{" "}
              {dollars(f.additional_keys * f.unit_cost_cents)}. Shared inventory
              is counted across periods; do not add stock totals together.
              Regional restrictions can increase requirements.
            </p>
            <p>
              Expenditure: {dollars(f.expenditure_cents)} · Outstanding earned
              liability: {dollars(f.outstanding_liability_cents)} · Total
              underwriting: {dollars(f.committed_cents)} /{" "}
              {dollars(f.budget_cents)}. Underwriting also retains the unearned
              allowance for accepted members.
            </p>
            {(f.additional_keys > 0 || f.available_keys < 5) && (
              <strong role="status">
                Low stock — replenish compatible legitimate keys. Earned rewards
                remain valid.
              </strong>
            )}
          </div>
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
            ].map((g) => (
              <fieldset key={g.name}>
                <legend>{g.name}</legend>
                {g.name === "Regular week" && (
                  <label>
                    Maximum games per member per week
                    <input
                      type="number"
                      min="1"
                      max="20"
                      required
                      value={g.rules.user_cap}
                      onChange={(e) =>
                        g.set((r) => ({
                          ...r,
                          user_cap: e.target.valueAsNumber,
                          terms: r.terms.replace(
                            /up to \d+ games/i,
                            `up to ${e.target.valueAsNumber} games`,
                          ),
                        }))
                      }
                    />
                  </label>
                )}
                <fieldset>
                  <legend>Eligible providers · integrations unchanged</legend>
                  {DEFAULT_RULES.providers.map((provider) => (
                    <label className={styles.check} key={provider}>
                      <input
                        type="checkbox"
                        checked={g.rules.providers.includes(provider)}
                        onChange={(e) =>
                          g.set((r) => ({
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
                    value={g.rules.terms}
                    onChange={(e) =>
                      g.set((r) => ({ ...r, terms: e.target.value }))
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
            {data.periods
              .filter((p) => p.settings.fulfillment_model === "flexible")
              .map((p) => (
                <Funding
                  key={p.id}
                  period={p.id}
                  label={
                    p.id === l.intro_id ? "Weekend funding" : "Weekly funding"
                  }
                  existing={data.flexible?.find((f) => f.period_id === p.id)}
                  busy={busy}
                  run={run}
                />
              ))}
            <p>
              Import licensed GLOBAL keys below, verify distribution rights,
              regions and actual supplier cost, and approve a budget for BOTH
              periods. Initial compatible inventory is required for activation,
              but every participant need not have a key in stock. Keep a
              replacement buffer in the private budget. Import more keys or
              raise funding at any time; no restart is needed.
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
function Funding({
  period,
  label,
  existing,
  busy,
  run,
}: {
  period: string;
  label: string;
  existing?: NonNullable<AdminSnapshot["flexible"]>[number];
  busy: boolean;
  run: (action: string, body?: object) => Promise<unknown>;
}) {
  const [budget, setBudget] = useState(existing?.budget_cents ?? 0),
    [unit, setUnit] = useState(existing?.unit_cost_cents ?? 0);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void run("admin_flex_funding", {
          period,
          budget_cents: budget,
          unit_cost_cents: unit,
        });
      }}
    >
      <fieldset>
        <legend>{label}</legend>
        <label>
          Approved liability budget (USD cents)
          <input
            type="number"
            required
            min={Math.max(1, existing?.committed_cents ?? 0)}
            max="100000000"
            value={budget}
            onChange={(e) => setBudget(e.target.valueAsNumber)}
          />
        </label>
        <label>
          Conservative replacement cost per game (USD cents)
          <input
            type="number"
            required
            min="1"
            max="1000000"
            disabled={!!existing}
            value={unit}
            onChange={(e) => setUnit(e.target.valueAsNumber)}
          />
        </label>
        <p>
          Use a sustainable replenishment price, not a cheap introductory unit
          cost. Estimates are fixed after underwriting starts. More expensive
          games require additional approved headroom. New enrollment pauses when
          the budget cannot cover the full per-member allowance; existing
          obligations stay covered.
        </p>
        <button disabled={busy}>Verify funding / increase budget</button>
        {existing && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run("admin_flex_pause", {
                period,
                paused: !existing.enrollment_paused,
              })
            }
          >
            {existing.enrollment_paused
              ? "Resume new commitments"
              : "Emergency pause new commitments"}
          </button>
        )}
      </fieldset>
    </form>
  );
}
