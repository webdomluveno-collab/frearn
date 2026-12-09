# Freearn Weekly Rewards — staging and activation

Status: implementation branch only. Feature OFF by default. No deployment, production migration, real key import, provider change or live financial operation is part of this delivery.

## Architecture and invariants

`021_weekly_rewards.sql` adds the private `weekly_rewards` schema and a service-only `public.weekly_rewards_api` facade. It never writes to, installs triggers on, or changes the financial ledger, provider callbacks, payouts, withdrawals, referral calculations or authentication. Session and administrator authorization reuse the existing trusted Supabase user lookup and `ADMIN_EMAILS` allowlist. The facade is deliberately not callable by anon/authenticated roles; its admin argument must only be supplied by the administrator route after that check.

Tables: config versions, emergency control, period snapshots, privacy preferences/holds, participant entries, encrypted inventory, milestone entitlements, permanent allocations/replacements, personal goals, audit, durable rate buckets. All tables have RLS enabled and no end-user grants/policies. No destructive migration or retention job is supplied. Restrictive foreign keys protect allocation history from deletion.

Progress is calculated in PostgreSQL integer cents from positive survey/offer credits with an allowed provider and nonempty external transaction ID. A provider transaction is counted once across reward types. Pending amounts are shown separately. Referral rewards, adjustments, withdrawals, reversals, unconfigured providers and explicitly marked test/demo/sandbox rows are excluded. A reversal matching the provider and external transaction excludes the original credit. High-risk fraud flags, administrative holds, provider test account app metadata and suspended accounts block new enrollment/claims and public rankings.

The authoritative attribution fallback is **the first ledger row's server-created `created_at`**, not a client timestamp, callback completion claim or the time its status changes. Existing providers do not share a reliable normalized completion time. Thus pending rows confirmed later update their original week; a callback first arriving next week belongs to its first-recorded week. A manual MoneyRain approval first creating a ledger row belongs to that ledger week. This intentionally does not backdate using arbitrary provider payloads. Validate this published rule before launch.

## Calendar and rollover

Weeks are local Monday 00:00 through the following Monday 00:00 exclusive. PostgreSQL converts each local boundary independently to UTC, so Prague DST weeks are 167 or 169 hours where appropriate. Current periods are resolved on request, without a cron dependency. A unique start time makes creation idempotent. Settings are snapshotted for the entire period. The timezone is configurable for the first campaign, then locked to prevent overlapping calendars; changing it later needs a separately reviewed transition migration.

Configuration only becomes effective at a future Monday in the selected timezone. Both enabled and disabled future versions are supported. Emergency pause stamps a server cutoff on the current period and blocks new enrollments. Credits originally recorded before that cutoff can still confirm later. Existing claims/history stay available. Resume is possible in a subsequent non-cutoff week. The server feature flag is a separate hard gate, not the normal way to pause a funded campaign.

## Funding model — read before activation

Users explicitly accept the week's terms and enroll. Before accepting enrollment, the database reserves **the full per-person weekly cap** from compatible funded stock, not just the first key. This honors simultaneous milestones and later confirmations without creating an unbounded liability. Earnings already recorded in that funded calendar week can count when the user enrolls. No reserved key is sold or deducted from a user's cash balance.

Funded inventory consumes the period's budget at acquisition cost before promotion. Replacement costs also consume that original budget. Keys reserved to a participant, including unused higher milestones, are not automatically recycled after rollover. This deliberately conservative model keeps capacity for arbitrarily late confirmations; operators must budget for all enrollment reservations, including people who never complete all milestones. There is no automatic rollover of inventory into a later campaign. Launch small.

Admission uses the configured participant cap and a full set of compatible keys. Public marketing additionally requires sufficient unassigned GLOBAL stock. Country-specific inventory is supported for a single ISO country code; other restrictions must not be encoded as GLOBAL. Multi-country region groups are not implemented. Inventory advertised or reserved to participants cannot be casually disabled. Pause first and arrange reviewed replacement stock if a supplier problem affects funded inventory. Earned entitlements remain visible as awaiting stock if an operational fault makes their reserved key unavailable.

Allocation chooses different titles/App IDs where compatible stock permits; there are no rarity tiers, rerolls, paid openings or losing rewards. Selection/allocation happens transactionally on the server before any animation. Assigned originals and replacements remain permanently attributable; a retry returns the original assignment. Reversal disputes never debit cash or revoke/reassign an issued key. Administrators may explicitly honor a disputed entitlement with evidence; financial approval and account holds still apply.

## Local verification and preview

Use the Node 24 runtime required by this workspace, then:

```sh
npm ci
npm test
npm run typecheck
npm run lint
npm run build
node scripts/qa/rewards/preview-server.mjs
```

Preview: http://127.0.0.1:3110/ (loopback only). `?new`, `?empty`, `?admin` exercise different states. It imports the actual frontend components and uses explicitly synthetic data. Next link/image/router adapters are preview-only files. No fake login route or production auth bypass exists. Preview claim demonstrates only the animation; it never allocates a key. Other mutations are disabled. The preview server defines an empty environment for client modules and has no backend connection. Stop it with Ctrl-C.

`database/weekly-rewards.test.ts` uses an in-memory PGlite database and synthetic ciphertext. It does not connect to Supabase. It checks SQL behavior, privileges, calendar boundaries, eligibility, reservations, budgets, disputes and repeated claims. Parallel calls in PGlite share one connection; this is **not** a multi-connection load test. Before release, run the staging procedure below against an independent PostgreSQL instance, including genuinely simultaneous sessions.

Visual QA scripts `capture.mjs` and `audit.mjs` use the workspace Playwright runtime and browser/axe installations; adjust their local runtime paths on another host. `REWARDS_QA_OUT` selects the output directory. No screenshot test uses production accounts. The CSV template contains only a header and no activation keys.

The Supabase CLI migration generator was attempted but its native binary exits with SIGILL on this host. The migration therefore follows this repository's existing numeric sequence. SQL was tested directly in PGlite. Before applying through a Supabase CLI deployment pipeline, normalize/reconcile migration history in staging; do not blindly run `db push` against production.

## Secure staging setup

1. Provision an isolated Supabase project matching existing migrations and auth/profile schema. Do not copy production personal data, sessions, keys or credentials. Back up the staging DB.
2. Review and apply `database/migrations/021_weekly_rewards.sql` to **staging only**, following the repository's existing SQL migration procedure. Verify private schema is not an exposed API schema. Run Supabase database advisors in that environment. Confirm anon/authenticated cannot read private tables or call the facade; service_role can call only the intended facade.
3. Set server-only `WEEKLY_REWARDS_ENABLED=false` initially. Generate two independent random 32-byte values encoded as 64 hex characters for `WEEKLY_REWARDS_ENCRYPTION_KEY` and `WEEKLY_REWARDS_FINGERPRINT_KEY`. Do not reuse the service role key, put these in client environment variables, or commit them. Securely back up both secrets with the database.
4. AES-256-GCM encrypts normalized keys with random nonces and fixed versioned AAD. HMAC-SHA256 with a separate stable fingerprint secret prevents duplicate import. Changing the fingerprint secret breaks duplicate detection. Rotation/re-encryption tooling is not included: retain v1 secrets until a separately reviewed rotation is complete. Never discard keys needed to decrypt historical rewards.
5. Keep key reveal/claim/admin endpoints outside request/response body logging, session replay and analytics capture. Keys exist only in the authenticated private POST response and transient component state. Hide/copy controls do not use localStorage; reveal hides after 30 seconds or window blur. HTTPS is required in staging/live deployments. Restrict service-role access as for existing financial code.
6. Create staging-only users/admins. Import clearly synthetic keys matching the Steam syntax; never distribute these as valid games. Schedule a future Monday. For a time-controlled PostgreSQL staging test, seed isolated test fixtures directly like the automated test; do not add a clock override or authentication bypass to deployed application code.
7. Test a real multi-session claim race, simultaneous last-place enrollments, duplicate import, failed bulk funding rollback, cross-user reveal, invalid-key replacement and authorization with distinct accounts. Check that the ordinary ledger is byte-for-byte unchanged by reward operations. Verify host proxy headers preserve same-origin checks.
8. Check authenticated rendered UI with the real staging session/DB; the disconnected preview is not an end-to-end Supabase staging deployment. Inspect desktop/mobile, both themes, reduced motion and keyboard use. Verify server time rollover, cookies, no shared caches and no secret-bearing logs.

## Inventory import

Authorized administrators use `/admin/rewards`, linked from Control Center. This setup interface remains available when the server feature flag is off.

CSV header (also `/rewards-inventory-template.csv`):

```csv
key,title,app_id,artwork,region,instructions,cost_cents,source,batch
```

Use a licensed supplier and verify distribution rights before import. Each row needs title, GLOBAL or one ISO country, instructions, integer acquisition cost in USD cents, supplier source and batch. Optional App ID must be a positive integer; optional artwork must be HTTPS on the allowlisted Steam CDNs. CSV supports quoted fields/commas/newlines. Maximum 200 keys / 100 KB per import. Single-key import uses the same header and one row. No template contains usable keys.

Validate/preview first. Preview excludes plaintext, ciphertext and fingerprints and checks duplicates both within the batch and against inventory. Commit revalidates everything; a duplicate aborts the whole batch. Plaintext textarea/file data is cleared from component state after success and is never echoed back. Inventory lists safe metadata only. Unfunded unused stock can be disabled or quarantined; funded/assigned stock is protected. Supplier-reported invalid reserved stock can be quarantined only through the atomic reserved-key replacement form: a compatible unused key must take its reservation within the same transaction and budget. Review issued-key reports before choosing a compatible unused replacement and entering evidence. Original and replacement both stay in the user's collection.

## Exact activation sequence — requires separate release approval

1. Complete independent PostgreSQL/Supabase staging tests and review actual key licenses, region restrictions, acquisition costs, fraud policy, privacy controls and published terms. Confirm provider integrations currently enabled in Freearn; selecting an eligibility source does not enable that provider.
2. Obtain explicit approval to ship the branch and apply the reviewed additive migration using the established production procedure. No command in this document is authorization to deploy.
3. Configure the two secret values on the server. Keep `WEEKLY_REWARDS_ENABLED=false`. In `/admin/rewards`, schedule enabled campaign rules at the **next or a later Monday 00:00**, as an ISO timestamp with the correct timezone offset. Keep settlement required and manual fulfillment for the initial launch. Set milestone 1000 cents, cap 4 or lower, explicit participant capacity, budget, eligible providers and honest terms. There is no automatic activation on import.
4. Import legitimate stock with verified rights. Select appropriate available keys and fund that exact calendar week. Reserve at least `participant capacity × user cap` compatible keys; leave a separate funded budget buffer and available licensed stock for replacements. Check all costs against the budget. A funded future week remains hidden until its configured start.
5. Enable the server flag through the normal approved release configuration **and rebuild with it present in the build environment**. The previously disabled build can have a statically generated homepage; changing runtime environment alone does not regenerate that marketing page. Once built with the flag enabled, campaign/funding reads explicitly disable shared caching. At the configured week boundary, use Resume in Rewards Management; initial control is paused by default. The current week's funded GLOBAL stock and participant capacity must both be available before public promotion appears. An explicit operator resume prevents accidental activation after migration.
6. Verify public promotion, mobile/desktop gift navigation, terms and enrollment capacity. Users explicitly join to reserve their gifts. Verify one synthetic staging flow before live participation; do not execute real financial transactions as a launch test.
7. Reconcile actual provider payments from external statements. Choose the exact participant/week, enter only the corresponding verified eligible earning cents and an evidence reference. Confirmed credits are **never automatically represented as provider cash receipts**. Manual reconciliation/release is the initial supported settlement mechanism; there is no provider settlement feed in the existing application.
8. Monitor inventory, outstanding entitlements, weekly reserved/spent cost, remaining participant capacity and audit. Use Pause before stock/licensing/fraud problems can affect new participation. Disable a future campaign through a next-period config version if not replenishing inventory.

### Recommended initial capacity

**Zero live participants until real licensed inventory, acquisition costs and funding are verified.** A conservative first pilot is **5 members × 4 milestones = 20 reserved GLOBAL keys**, with at least several compatible replacement keys and a budget covering the full 20-key acquisition cost plus replacements. At an illustrative acquisition cost of $1 per key, that means at least $20 reserved plus a separate $5 replacement budget; these are examples, not current inventory/pricing. Reduce capacity if real costs or stock do not cover it. Never infer provider settlement from wallet credits to fund this program.

## Operations, capacity and limits

The first release serializes campaign mutations under a PostgreSQL transaction advisory lock, with row locks and unique entitlement/assignment/fingerprint constraints as additional protections. This favors correctness at pilot capacity, not high-throughput operation. API requests use committed, durable per-user/action minute buckets before the main operation, so rejected claim/reveal attempts still count. A successful response retry cannot add keys. Rate bucket rows are reused; no delete-based cleanup is needed.

Admin lists intentionally show the latest 500 inventory/entry records, 100 reports/disputes/audits and 52 periods; totals cover all inventory. Operate the initial pilot within these bounds. Paginated inventory management/export and a dedicated settlement ingestion pipeline are follow-up work before scaling. Leaderboards show up to 50 opt-in members with live verified totals and stable joined-time/entry tie breaks. Period identity and archives persist; a late confirmation or privacy opt-out can update historical rankings. A top-50 member sees a personal highlight; lower ranks are not yet displayed as a separate personal row.

## Rollback and incident response

- Prefer **Pause future earning** in `/admin/rewards`. This records a cutoff and preserves confirmations for earlier recorded credits, claims, collection, history and audit.
- If necessary, disable `WEEKLY_REWARDS_ENABLED` in the approved application configuration and redeploy/roll back application code using the established release workflow. The hard flag hides reward endpoints/pages, including collection, until safely restored. It does not revoke keys or alter balances. Provide support access while unavailable.
- Do not drop the schema, delete reservations, recycle assigned keys, modify historical periods, restore an old financial DB snapshot or reset balances. Preserve encrypted DB backups and secret material together. Roll back application code only, retaining the additive schema and durable assignments.
- Investigate audit/metadata without logging or exporting plaintext keys. Quarantine unused unfunded suspect stock; pause and manually arrange licensed compatible replacements for funded stock. Process issued-key reports with an audited replacement operation; no automatic cash debit or key revocation exists.
