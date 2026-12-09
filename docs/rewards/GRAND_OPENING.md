# Grand Opening Weekend — production operator guide

The release installs the Grand Opening feature **disabled**, without campaign rows, game keys, allocations or financial operations. Email work is preserved separately on `codex/grand-opening-weekend` for Morísek. No SMTP configuration, announcement migration, recipient processing or sending belongs to this production release.

## Campaign rules

| Period | Europe/Prague boundaries, end exclusive | UTC | Milestone / cap |
| --- | --- | --- | --- |
| Grand Opening Weekend | December 11, 2026 00:00 → December 14 00:00 | December 10 23:00Z → December 13 23:00Z | $5 verified eligible earnings; maximum 1 game/member |
| First regular week | December 14 00:00 → December 21 00:00 | December 13 23:00Z → December 20 23:00Z | $10/milestone; administrator-selected per-member cap |

Later weeks remain Monday 00:00 to Monday 00:00 Prague, including DST. The database selects periods transactionally and idempotently; no reset job, balance reset or inventory recycling is used. Current progress changes to the new period; old entries, pending confirmations, entitlements and collection remain. Members enroll separately in each period so inventory can be reserved before a promise is made.

The existing first-ledger-record attribution rule is unchanged: only verified eligible positive provider earnings first recorded inside the period count. Pending rows confirmed later retain their original period. A callback first received after the weekend is not backdated using an untrusted completion field. Withdrawals do not reduce progress. Provider callbacks, HMAC verification, payout percentages and all cash ledger/withdrawal operations are preserved.

## Exact administrator URL

Sign in using an existing account authorized by `ADMIN_EMAILS`, then open:

**https://freearn.online/admin/rewards**

Unauthorized requests deliberately return 404. The setup page remains available while `WEEKLY_REWARDS_ENABLED=false`.

## Secure server configuration before importing

Keep `WEEKLY_REWARDS_ENABLED=false` until licensed stock, budgets and explicit owner activation are ready. Through the existing Netlify site's server environment, provision two **different** random 32-byte secrets encoded as 64 hex characters:

- `WEEKLY_REWARDS_ENCRYPTION_KEY`
- `WEEKLY_REWARDS_FINGERPRINT_KEY`

Generate each separately using `openssl rand -hex 32` in a secure terminal, save it directly in the hosting secret store, and keep a secure backup. Never paste either value into chat, Git, screenshots, CSV metadata or `NEXT_PUBLIC_` variables. Do not replace existing configured secrets: changing encryption makes old inventory unreadable; changing fingerprint keys undermines duplicate detection. Rebuild through the established hosting workflow if required by environment changes. No secret values were accessed or generated for this release; hosting-secret provisioning requires the operator's Netlify administration access.

The existing import encrypts keys with AES-256-GCM using a fresh nonce and authenticated context, and deduplicates normalized keys with a separate HMAC fingerprint. Inventory/RPC access is service-only, with private RLS tables; users see only their own committed allocations. No plaintext activation keys are displayed in admin lists, metadata previews or audit payloads.

## Import purchased Steam keys

1. Verify supplier legitimacy, redistribution rights, working keys, activation countries, titles and **actual USD acquisition costs** before import. Do not use purchased keys as test fixtures.
2. In `/admin/rewards`, use **Import legitimate keys** and download the CSV header from **https://freearn.online/rewards-inventory-template.csv**:

   ```csv
   key,title,app_id,artwork,region,instructions,cost_cents,source,batch
   ```

3. Use one row for an individual import or multiple rows for bulk import. `app_id` / `artwork` may be empty; prices must be integer cents. Region must be `GLOBAL` or one ISO country code. Artwork, if supplied, must use an allowed Steam CDN. Include activation instructions, legitimate source and batch. Never put keys or supplier credentials into title/instructions/source/evidence fields.
4. Choose a CSV file or paste it into **CSV contents**. Maximum 200 rows per request and 100 KB CSV. Check the distribution-rights confirmation, click **Validate & preview**, inspect the safe metadata and then click **Confirm inventory import**. Duplicate batches abort atomically. Import does not start the campaign or assign a key to a user.

## Prepare stock and funding; keep activation off

1. Before Friday 00:00 Prague, use **Grand Opening Weekend**. Choose intro capacity `I`, regular capacity `W`, regular per-member cap `C`, eligible providers and separate budgets using actual acquisition costs. Defaults of 5 /5 /4 and zero budgets are unsaved examples, not promised capacity. Intro $5/cap1, regular $10, Prague timezone, manual release and settlement verification are fixed. Review the published terms and click **Prepare two campaigns · no activation**. The first regular config is created in the same transaction; do not separately schedule a duplicate December 14 config.
2. Select `I` available GLOBAL keys in the inventory list and click **Fund weekend**. Select different `W × C` GLOBAL keys and click **Fund regular week**. Use these explicit period buttons, not calendar-week funding for the Friday period. Selection clears after each operation.
3. Select additional compatible GLOBAL keys and click **Hold as replacement stock**. At least one dedicated backup is required; choose a reserve appropriate to supplier risk. Protected backups are excluded from enrollment and consumed only through audited replacements.
4. Minimum stock = **I + W×C + R**, with R≥1. If introductory stock costs A, regular stock costs B and held replacement stock costs D, require **intro budget≥A+D** and **regular budget≥B+D**. Example only: I=5, W=5, C=4 and R=5 at an actual $1/key needs 30 keys, intro budget≥$10 and regular budget≥$25. Use actual stock and costs. No future week is promised without separate funding.
5. Verify the full configured capacities, stock regions, budgets, replacement reserve and authorized synthetic staging checks. Leave global pause in place. Import and funding alone do not enable public promotion or enrollment.

## Explicit activation — owner action only

Only after the owner has uploaded legitimate stock, verified funding and explicitly approved activation:

1. Set `WEEKLY_REWARDS_ENABLED=true` in the approved Netlify **build and server** contexts and rebuild/redeploy. A runtime-only toggle cannot regenerate a homepage built while the flag was off. No banner appears until the database approval and funded availability also pass.
2. In Grand Opening Weekend enter exactly **`APPROVE FUNDED GRAND OPENING`**, then click **Approve funded campaign & publication**. This verifies both period capacities, compatible reserves, budgets and no cutoff, records actor/time and removes the preparation pause. **This button activates the program; do not click it during preparation.**
3. The funded countdown may appear before Friday, but enrollment remains unavailable until December 11 00:00 Prague. At Monday December 14 00:00 the database automatically selects regular $10 rules. Old gifts remain available; users enroll in the new week separately. No production key claim or real financial transaction is needed for a smoke test.
4. Reconcile actual verified provider receipts by exact member/period in existing management and document nonsecret evidence before manual release. A confirmed provider credit alone is not settled provider cash. Existing idempotent claims and report/replacement procedures remain in effect. Replacements use the original period budget and never reassign already issued keys.

Setup refuses backdating after Friday begins. If preparation misses the deadline, agree revised dates in a reviewed change rather than editing the clock or historical snapshots. Pausing an active period records a permanent earning cutoff; pre-cutoff late confirmations and earned gifts remain. Reservations are retained for late confirmations instead of silently recycling unearned capacity.

## Security maintenance in this release

Next.js 14.2.35 was replaced by pinned **15.5.29**, with compatible React 19 and theme dependencies. Only asynchronous request-context access was adapted; session checks, provider conditions and financial RPC arguments are unchanged. PostCSS and source-map-js were pinned to patched compatible versions; Windows-only cross-spawn build issues were also patched.

Primary references: [Next Windows RCE](https://github.com/vercel/next.js/security/advisories/GHSA-p293-qw3h-jr36), [AVIF optimization RCE](https://github.com/vercel/next.js/security/advisories/GHSA-2xp9-vwfh-vxw4), [SVG optimization RCE](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw), [November security release](https://nextjs.org/blog/november-2026-security-release), [Next 15 request API changes](https://nextjs.org/docs/app/guides/upgrading/version-15). Netlify's [adapter uses its Image CDN](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/) rather than the standard image server; live response headers matched that routing. The release patches affected dependencies instead of relying solely on this deployment characteristic.

The remaining production audit finding is [Zod collection resource exhaustion](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). All collection schemas in this release are in administrator-only rewards configuration/import. Requests are authenticated and same-origin; body length and collection counts (200 keys/IDs, 5 providers) are checked **before** Zod traversal. Public provider/financial schemas are scalar objects, and their business validation is unchanged. The high-severity audit entry remains visible; it is not misrepresented as a clean audit or silently hidden through a compatibility import. No Zod major migration was introduced into financial validation.

## Release and rollback

Only additive migration **022 Grand Opening** is applied after existing Weekly Rewards 021. No announcement/SMTP migration is part of this release. Migration 022 creates no campaign, keys or allocations and does not unpause the program. Protected database function/column/policy fingerprints are compared before/after; existing financial tables are not written.

Record the deployed commit and healthy hosting deploy before release. If a feature regression occurs, keep the program disabled, pause new earning through the audited control if already activated, and use a reviewed forward fix or feature revert **retaining the security dependency patches**. Do not reintroduce the old vulnerable framework as a routine rollback. Never drop schemas, restore an old financial database, delete entitlements/reservations, rotate away decryption keys or force-push. Preserve historical fulfillment and audit evidence. All deployment/activation flags and provider/security values remain independent; this release does not activate the campaign.
