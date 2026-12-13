"use client";
import { useState } from "react";
import Link from "next/link";
import { DEFAULT_RULES, dollars, type Rules } from "@/lib/rewards/model";
import { parseKeyCsv } from "@/lib/rewards/validation";
import styles from "./rewards.module.css";
import { LaunchAdmin } from "./launch-admin";
import { QuickKeyStock } from "./quick-key-stock";
type KeyRow = {
  id: string;
  title: string;
  app_id: number | null;
  region: string;
  status: string;
  cost_cents: number;
  source: string;
  batch: string;
  entry_id: string | null;
  period_id: string | null;
};
export interface AdminSnapshot {
  fulfillment?: {
    participants: number;
    completed_intro: number;
    entitlements: number;
    available_keys: number;
    outstanding: number;
    additional_keys: number;
    replenishment_cost_cents: number;
    outstanding_liability_cents: number;
    committed_cents: number;
    budget_cents: number;
    expenditure_cents: number;
  };
  flexible?: {
    period_id: string;
    starts_at: string;
    budget_cents: number;
    unit_cost_cents: number;
    committed_cents: number;
    enrollment_paused: boolean;
    participants: number;
    completed_intro: number;
    entitlements: number;
    outstanding: number;
    available_keys: number;
    additional_keys: number;
    expenditure_cents: number;
    outstanding_liability_cents: number;
  }[];
  launch?: {
    intro_id: string;
    regular_id: string;
    approved_at: string | null;
  } | null;
  launch_backups?: number;
  launch_backup_ids?: string[];
  config: { settings: Rules; effective_at: string } | null;
  paused: boolean;
  inventory: KeyRow[];
  counts: Record<string, number> | null;
  cost: number;
  periods: {
    id: string;
    starts_at: string;
    ends_at: string;
    funded_cost_cents: number;
    issued_cost_cents: number;
    remaining_places: number;
    settings: Rules;
    participants: number;
    outstanding: number;
  }[];
  entries: {
    id: string;
    user_id: string;
    period_id: string;
    confirmed_cents: number;
    reconciled_cents: number;
    released: boolean;
  }[];
  disputes?: {
    id: string;
    entry_id: string;
    milestone: number;
    disputed: boolean;
    honored: boolean;
  }[];
  reports: {
    id: string;
    entitlement_id: string;
    report: string;
    resolution: string | null;
  }[];
  audit: {
    id: number;
    actor: string;
    action: string;
    created_at: string;
    details: unknown;
  }[];
}
export function RewardsAdmin({
  initial,
  preview = false,
}: {
  initial: AdminSnapshot;
  preview?: boolean;
}) {
  const [reservedReplacement, setReservedReplacement] = useState({
    id: "",
    key: "",
    note: "",
  });
  const [data, setData] = useState(initial),
    [rules, setRules] = useState(initial.config?.settings ?? DEFAULT_RULES),
    [effective, setEffective] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [csv, setCsv] = useState(""),
    [importPreview, setImportPreview] = useState<
      | { title: string; region: string; cost_cents: number; batch: string }[]
      | null
    >(null),
    [selection, setSelection] = useState<string[]>([]),
    [week, setWeek] = useState(""),
    [reconcile, setReconcile] = useState({ entry: "", cents: 0, note: "" }),
    [replacement, setReplacement] = useState({
      allocation: "",
      key: "",
      note: "",
    }),
    [excludedUser, setExcludedUser] = useState(""),
    [review, setReview] = useState({ id: "", honor: false, note: "" });
  async function run(action: string, body: object = {}) {
    if (preview) {
      setMessage("Isolated preview: no changes saved.");
      return null;
    }
    setBusy(true);
    setMessage("");
    try {
      const r = await fetch("/api/admin/rewards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ action, ...body }),
      });
      const result = await r.json();
      if (!r.ok)
        throw new Error(result.error?.replaceAll("_", " ") ?? "Request failed");
      if (
        action === "admin_import" &&
        "preview" in body &&
        (body as { preview: boolean }).preview
      ) {
        setImportPreview(result.preview);
        setMessage(
          "Preview validated. Confirm distribution rights and metadata before import.",
        );
      } else {
        const response = await fetch("/api/admin/rewards", {
          cache: "no-store",
        });
        if (!response.ok)
          throw new Error("Refresh management to see the saved operation.");
        setData(await response.json());
        setSelection([]);
        setMessage("Saved and audited.");
      }
      return result;
    } catch (e) {
      setMessage((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }
  const field = <K extends keyof Rules>(key: K, value: Rules[K]) =>
    setRules((r) => ({ ...r, [key]: value }));
  return (
    <main className={styles.root} style={{ padding: 24 }}>
      {preview && (
        <p className={styles.notice}>
          ISOLATED STAGING PREVIEW · Synthetic inventory
        </p>
      )}
      <Link href="/admin/control-center">← Control Center</Link>
      <QuickKeyStock preview={preview} />
      <details className="mx-auto mt-6 max-w-6xl">
        <summary className="cursor-pointer rounded-xl p-3 font-medium">Advanced rewards settings</summary>
      <header className={styles.sectionTitle}>
        <h1 style={{ fontSize: 60, overflowWrap: "anywhere" }}>
          Rewards Management
        </h1>
        <span>NO CASH LEDGER OPERATIONS</span>
      </header>
      <p>
        Stock and funding first. Publishing a funded week reserves full
        per-person capacity. Enrollment reservations remain available for late
        confirmations.
      </p>
      <div role="status" className={styles.notice}>
        {message ||
          `New participation is ${data.paused ? "paused" : "allowed by campaign rules"}. Server feature flag remains an additional gate.`}
      </div>
      <div className={styles.actions}>
        <button disabled={busy} onClick={() => void run("admin_pause")}>
          Pause future earning now
        </button>
        <button disabled={busy} onClick={() => void run("admin_resume")}>
          Resume eligible current week
        </button>
      </div>
      <section className={styles.progress} style={{ marginTop: 30 }}>
        <dl>
          <div>
            <dt>Total keys</dt>
            <dd>
              {Object.values(data.counts ?? {}).reduce((n, v) => n + v, 0)}
            </dd>
          </div>
          {["available", "reserved", "assigned", "quarantined", "disabled"].map(
            (s) => (
              <div key={s}>
                <dt>{s}</dt>
                <dd>{data.counts?.[s] ?? 0}</dd>
              </div>
            ),
          )}
          <div>
            <dt>Total acquisition cost</dt>
            <dd>{dollars(data.cost)}</dd>
          </div>
          <div>
            <dt>Outstanding entitlements</dt>
            <dd>{data.periods.reduce((n, p) => n + p.outstanding, 0)}</dd>
          </div>
        </dl>
        <div>
          <h2>Inventory health</h2>
          <p>
            {(data.counts?.available ?? 0) < rules.user_cap
              ? "Low stock: do not advertise new places until stock is funded."
              : "Available inventory is not yet a promise. Fund a period before advertising."}
          </p>
          <p>
            Assigned keys are claimed keys. Quarantined originals remain in
            allocation history. All costs include reservations; replacements
            consume the same campaign budget.
          </p>
        </div>
      </section>
      <LaunchAdmin data={data} selection={selection} busy={busy} run={run} />
      <div className={styles.lowerGrid}>
        <section>
          <h2>Next campaign rules</h2>
          <p>
            Changes apply at a future Monday boundary. Existing period snapshots
            and entitlements cannot be overwritten. Timezone is fixed after
            first configuration to prevent overlapping weeks.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run("admin_config", {
                settings: rules,
                effective_at: effective,
              });
            }}
          >
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={rules.enabled}
                onChange={(e) => field("enabled", e.target.checked)}
              />{" "}
              Enabled by campaign rules
            </label>
            <label>
              Effective Monday (ISO timestamp with timezone)
              <input
                required
                placeholder="2026-12-14T00:00:00+01:00"
                value={effective}
                onChange={(e) => setEffective(e.target.value)}
              />
            </label>
            <label>
              Timezone
              <input
                required
                value={rules.timezone}
                onChange={(e) => field("timezone", e.target.value)}
              />
            </label>
            {(
              [
                ["milestone_cents", "Milestone (USD cents)"],
                ["user_cap", "Maximum milestones per member"],
                ["capacity", "Maximum weekly participants"],
                ["budget_cents", "Weekly budget (USD cents)"],
              ] as const
            )
              .filter(
                ([key]) =>
                  key !== "capacity" || rules.fulfillment_model !== "flexible",
              )
              .map(([key, label]) => (
                <label key={key}>
                  {label}
                  <input
                    required
                    type="number"
                    min={key === "budget_cents" ? 0 : 1}
                    step="1"
                    value={rules[key]}
                    onChange={(e) => field(key, e.target.valueAsNumber)}
                  />
                </label>
              ))}
            <fieldset>
              <legend>Eligible providers (does not enable integrations)</legend>
              {DEFAULT_RULES.providers.map((provider) => (
                <label className={styles.check} key={provider}>
                  <input
                    type="checkbox"
                    checked={rules.providers.includes(provider)}
                    onChange={(e) =>
                      field(
                        "providers",
                        e.target.checked
                          ? [...rules.providers, provider]
                          : rules.providers.filter((p) => p !== provider),
                      )
                    }
                  />
                  {provider}
                </label>
              ))}
            </fieldset>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={rules.require_settlement}
                onChange={(e) => field("require_settlement", e.target.checked)}
              />{" "}
              Require documented financial reconciliation
            </label>
            <label>
              Fulfillment
              <select
                value={rules.fulfillment}
                onChange={(e) =>
                  field("fulfillment", e.target.value as Rules["fulfillment"])
                }
              >
                <option value="manual">Manual release</option>
                <option value="automatic">
                  Automatic after eligibility checks
                </option>
              </select>
            </label>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={rules.leaderboard}
                onChange={(e) => field("leaderboard", e.target.checked)}
              />{" "}
              Optional leaderboard
            </label>
            <label>
              Published terms
              <textarea
                required
                minLength={40}
                maxLength={4000}
                value={rules.terms}
                onChange={(e) => field("terms", e.target.value)}
              />
            </label>
            <button disabled={busy}>Schedule audited rules</button>
          </form>
        </section>
        <section>
          <h2>Import legitimate keys</h2>
          <p>
            Single row, bulk CSV or CSV file. Prices use integer USD cents.
            Artwork must use an approved Steam CDN. Regions are GLOBAL or a
            single ISO country code. Never paste supplier credentials.
          </p>
          <p>
            <a href="/rewards-inventory-template.csv" download>
              Download CSV template
            </a>
          </p>
          <label>
            Choose a CSV file
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) {
                  if (file.size > 100000) {
                    setMessage("CSV too large (100 KB maximum).");
                    return;
                  }
                  setCsv(await file.text());
                  setImportPreview(null);
                }
              }}
            />
          </label>
          <label>
            CSV contents
            <textarea
              value={csv}
              onChange={(e) => {
                setCsv(e.target.value);
                setImportPreview(null);
              }}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <label className={styles.check}>
            <input type="checkbox" required id="distribution-rights" /> I
            verified legitimate sourcing and distribution rights.
          </label>
          <button
            disabled={busy || !csv}
            onClick={() => {
              try {
                const rights = document.querySelector<HTMLInputElement>(
                  "#distribution-rights",
                );
                if (!rights?.checked) {
                  setMessage("Confirm distribution rights first.");
                  return;
                }
                void run("admin_import", {
                  keys: parseKeyCsv(csv),
                  preview: true,
                });
              } catch {
                setMessage(
                  "Invalid CSV. Use the template and validate every row.",
                );
              }
            }}
          >
            Validate & preview
          </button>
          {importPreview && (
            <>
              <h3>Import preview · {importPreview.length} keys</h3>
              <ul>
                {importPreview.map((k, i) => (
                  <li key={i}>
                    {k.title} · {k.region} · {dollars(k.cost_cents)} · {k.batch}
                  </li>
                ))}
              </ul>
              <button
                disabled={busy}
                onClick={async () => {
                  try {
                    const result = await run("admin_import", {
                      keys: parseKeyCsv(csv),
                      preview: false,
                    });
                    if (result) {
                      setCsv("");
                      setImportPreview(null);
                    }
                  } catch {
                    setMessage("Invalid CSV.");
                  }
                }}
              >
                Confirm inventory import
              </button>
            </>
          )}
          {rules.fulfillment_model === "flexible" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run("admin_flex_prepare_week", { week });
              }}
            >
              <h2 style={{ marginTop: 35 }}>Prepare future weekly funding</h2>
              <p>
                Create the next Monday period from its published rules, then
                approve its liability budget above. Existing periods stay
                unchanged. Keys stay in the shared inventory.
              </p>
              <label>
                Future Monday (ISO timestamp with timezone)
                <input
                  required
                  value={week}
                  onChange={(e) => setWeek(e.target.value)}
                  placeholder="2026-12-21T00:00:00+01:00"
                />
              </label>
              <button disabled={busy}>
                Prepare weekly funding · no activation
              </button>
            </form>
          ) : (
            <>
              {" "}
              <h2 style={{ marginTop: 35 }}>Fund a calendar week</h2>
              <p>
                Select available keys below. Funding counts their full
                acquisition costs against the week’s budget. Enrollment reserves
                up to the per-user cap. Global stock is required for public
                promotion; country stock can fulfill compatible members.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run("admin_fund", { week, ids: selection });
                }}
              >
                <label>
                  Week timestamp (ISO with timezone)
                  <input
                    required
                    value={week}
                    onChange={(e) => setWeek(e.target.value)}
                    placeholder="2026-12-14T00:00:00+01:00"
                  />
                </label>
                <p>{selection.length} keys selected</p>
                <button disabled={busy || !selection.length}>
                  Reserve selected stock for week
                </button>
              </form>
            </>
          )}
        </section>
      </div>
      <section>
        <h2>Inventory</h2>
        <p>
          Most recent 500 records. No activation keys are displayed here.
          Reserved or issued stock cannot be disabled.
        </p>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", fontSize: 12, textAlign: "left" }}>
            <caption className={styles.kicker}>SAFE INVENTORY METADATA</caption>
            <thead>
              <tr>
                {[
                  "Fund",
                  "Game / batch",
                  "Region",
                  "State",
                  "Cost",
                  "Action",
                ].map((h) => (
                  <th key={h} style={{ padding: 12 }} scope="col">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.inventory.map((k) => (
                <tr key={k.id}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select ${k.title} ${k.id}`}
                      disabled={k.status !== "available" || !!k.period_id}
                      checked={selection.includes(k.id)}
                      onChange={(e) =>
                        setSelection((s) =>
                          e.target.checked
                            ? [...s, k.id]
                            : s.filter((id) => id !== k.id),
                        )
                      }
                    />
                  </td>
                  <td style={{ padding: 12 }}>
                    {k.title}
                    <small style={{ display: "block" }}>
                      {k.batch} · {k.source}
                    </small>
                  </td>
                  <td>{k.region}</td>
                  <td>{k.status}</td>
                  <td>{dollars(k.cost_cents)}</td>
                  <td>
                    {!k.period_id && (
                      <select
                        aria-label={`Inventory state for ${k.title}`}
                        value={k.status}
                        disabled={busy}
                        onChange={(e) =>
                          void run("admin_key", {
                            id: k.id,
                            status: e.target.value,
                          })
                        }
                      >
                        <option>available</option>
                        <option>disabled</option>
                        <option>quarantined</option>
                      </select>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h2>Campaign archive & capacity</h2>
        {data.periods.map((p) => (
          <article key={p.id} className={styles.history}>
            <h3>
              {new Date(p.starts_at).toLocaleDateString("en-GB")} ·{" "}
              {p.settings.timezone}
            </h3>
            <p>
              {p.participants} / {p.settings.capacity} participants ·{" "}
              {p.outstanding} outstanding rewards · {p.remaining_places} funded
              places left · {dollars(p.issued_cost_cents)} issued ·{" "}
              {dollars(p.funded_cost_cents)} /{" "}
              {dollars(p.settings.budget_cents)} reserved / spent
            </p>
          </article>
        ))}
      </section>
      <div className={styles.lowerGrid}>
        <section>
          <h2>Financial reconciliation & release</h2>
          <p>
            Verified credits are not settled cash. Verify actual provider
            statements independently, document the evidence, then enter only the
            corresponding eligible user earnings in cents. This changes reward
            release only.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run("admin_reconcile", reconcile);
            }}
          >
            <label>
              Participant entry
              <select
                required
                value={reconcile.entry}
                onChange={(e) =>
                  setReconcile((r) => ({ ...r, entry: e.target.value }))
                }
              >
                <option value="">Choose entry</option>
                {data.entries.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.id} · verified {dollars(e.confirmed_cents)} · approved{" "}
                    {dollars(e.reconciled_cents)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Reconciled eligible earnings in cents
              <input
                required
                type="number"
                min={0}
                step={1}
                value={reconcile.cents}
                onChange={(e) =>
                  setReconcile((r) => ({ ...r, cents: e.target.valueAsNumber }))
                }
              />
            </label>
            <label>
              Evidence reference (no secrets)
              <textarea
                required
                minLength={10}
                value={reconcile.note}
                onChange={(e) =>
                  setReconcile((r) => ({ ...r, note: e.target.value }))
                }
              />
            </label>
            <button disabled={busy}>Record reconciliation & release</button>
          </form>
          <h3 style={{ marginTop: 30 }}>Reversal disputes</h3>
          <p>
            Honor a disputed entitlement only after reviewing the reversal and
            campaign funding. This preserves the reward promise without changing
            a cash balance. Account fraud holds and financial release checks
            still apply.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run("admin_review", review);
            }}
          >
            <label>
              Entitlement
              <select
                required
                value={review.id}
                onChange={(e) =>
                  setReview((r) => ({ ...r, id: e.target.value }))
                }
              >
                <option value="">Choose dispute</option>
                {data.disputes?.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.id} · milestone {d.milestone}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Review evidence
              <textarea
                required
                minLength={10}
                value={review.note}
                onChange={(e) =>
                  setReview((r) => ({ ...r, note: e.target.value }))
                }
              />
            </label>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={review.honor}
                onChange={(e) =>
                  setReview((r) => ({ ...r, honor: e.target.checked }))
                }
              />{" "}
              Honor this previously earned reward despite the reversal
            </label>
            <button disabled={busy}>Record dispute review</button>
          </form>
          <h3 style={{ marginTop: 30 }}>Account review</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run("admin_exclude", { user: excludedUser, excluded: true });
            }}
          >
            <label>
              User ID
              <input
                required
                value={excludedUser}
                onChange={(e) => setExcludedUser(e.target.value)}
              />
            </label>
            <button disabled={busy}>Hold rewards / exclude from ranking</button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void run("admin_exclude", {
                  user: excludedUser,
                  excluded: false,
                })
              }
            >
              Remove administrative hold
            </button>
          </form>
        </section>
        <section>
          <h2>Replace suspect reserved stock</h2>
          <p>
            Quarantine a supplier-reported invalid reserved key only while
            atomically reserving a compatible replacement. This preserves the
            participant’s promise. Both acquisition costs count against the
            period budget.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run("admin_reserved_replace", reservedReplacement);
            }}
          >
            <label>
              Reserved key
              <select
                required
                value={reservedReplacement.id}
                onChange={(e) =>
                  setReservedReplacement((r) => ({ ...r, id: e.target.value }))
                }
              >
                <option value="">Choose suspect reservation</option>
                {data.inventory
                  .filter((k) => k.status === "reserved")
                  .map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.id} · {k.title} · {k.region}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Compatible replacement
              <select
                required
                value={reservedReplacement.key}
                onChange={(e) =>
                  setReservedReplacement((r) => ({ ...r, key: e.target.value }))
                }
              >
                <option value="">Choose available stock</option>
                {data.inventory
                  .filter(
                    (k) =>
                      (k.status === "available" && !k.period_id) ||
                      data.launch_backup_ids?.includes(k.id),
                  )
                  .map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.id} · {k.title} · {k.region}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Supplier evidence
              <textarea
                required
                minLength={10}
                value={reservedReplacement.note}
                onChange={(e) =>
                  setReservedReplacement((r) => ({
                    ...r,
                    note: e.target.value,
                  }))
                }
              />
            </label>
            <button disabled={busy}>Quarantine & replace reservation</button>
          </form>
          <h2 style={{ marginTop: 30 }}>Disputes & replacements</h2>
          <p>
            Original assignments remain permanent. Review supplier evidence
            before replacing an invalid key. Replacement cost must fit the
            original campaign budget.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run("admin_replace", replacement);
            }}
          >
            <label>
              Reported allocation
              <select
                required
                value={replacement.allocation}
                onChange={(e) =>
                  setReplacement((r) => ({ ...r, allocation: e.target.value }))
                }
              >
                <option value="">Choose report</option>
                {data.reports
                  .filter((r) => !r.resolution)
                  .map((r) => (
                    <option value={r.id} key={r.id}>
                      {r.id} · {r.report}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Replacement stock
              <select
                required
                value={replacement.key}
                onChange={(e) =>
                  setReplacement((r) => ({ ...r, key: e.target.value }))
                }
              >
                <option value="">Choose unused key</option>
                {data.inventory
                  .filter(
                    (k) =>
                      (k.status === "available" && !k.period_id) ||
                      data.launch_backup_ids?.includes(k.id),
                  )
                  .map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.id} · {k.title} · {k.region}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Review evidence
              <textarea
                required
                minLength={10}
                value={replacement.note}
                onChange={(e) =>
                  setReplacement((r) => ({ ...r, note: e.target.value }))
                }
              />
            </label>
            <button disabled={busy}>Issue reviewed replacement</button>
          </form>
        </section>
      </div>
      <details className={styles.terms}>
        <summary>Recent audited operations</summary>
        {data.audit.map((a) => (
          <p key={a.id}>
            {a.created_at} · {a.action} · {a.actor}
            <br />
            <code style={{ overflowWrap: "anywhere" }}>
              {JSON.stringify(a.details)}
            </code>
          </p>
        ))}
      </details>
      </details>
    </main>
  );
}
