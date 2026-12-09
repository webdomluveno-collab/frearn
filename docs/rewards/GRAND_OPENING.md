# Grand Opening Weekend — production operator guide

The release installs the Grand Opening feature **disabled**, without campaign rows, game keys, allocations or financial operations. Email work is preserved separately on `codex/grand-opening-weekend` for Morísek. No SMTP configuration, announcement migration, recipient processing or sending belongs to this production release.

## Campaign rules

| Period | Europe/Prague boundaries, end exclusive | UTC | Milestone / cap |
| --- | --- | --- | --- |
| Grand Opening Weekend | December 11, 2026 00:00 → December 14 00:00 | December 10 23:00Z → December 13 23:00Z | $5 verified eligible earnings; maximum 1 game/member |
| First regular week | December 14 00:00 → December 21 00:00 | December 13 23:00Z → December 20 23:00Z | $10/milestone; administrator-selected per-member cap |

Later weeks remain Monday 00:00 to Monday 00:00 Prague, including DST. The database selects periods transactionally and idempotently; no reset job, balance reset or inventory recycling is used. Current progress changes to the new period; old entries, pending confirmations, entitlements and collection remain. Members enroll separately in each period. No physical key is reserved at enrollment. The full published per-member allowance is underwritten by a private, adjustable liability budget, independently of stock. This guarantees late confirmations remain covered. New enrollment pauses at insufficient funding; accepted members and earned rewards remain valid. There is no fixed participant count. The existing regular per-member default of 4 games is retained unless the owner explicitly changes that separate rule.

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

## Prepare inventory and funding; keep activation off

1. Before Friday 00:00 Prague, use **Grand Opening Weekend**. Review eligible providers and terms, and click **Prepare two campaigns · no activation**. The weekend is fixed to $5/one gift; the regular week uses $10 and the published per-member allowance (default 4). No participant capacity is configured. Existing legacy snapshots are not rewritten.
2. Import your purchased licensed keys into the shared inventory using the CSV procedure above. Approximately 20 keys is an operator estimate, not inventory imported by this release. Do not select or reserve an individual key for each potential participant. Replenishment uses the same import procedure at any time, without restarting.
3. For BOTH **Weekend funding** and **Weekly funding**, enter the actual approved **liability budget in USD cents** and a conservative sustainable **replacement cost per game in USD cents**. Click **Verify funding / increase budget**. These are private operational controls. Budget approval does not mean cash has been transferred or provider receipts verified.
4. Underwriting reserves `per-member allowance × estimated unit cost` when a member joins. This is a monetary commitment, not a physical key reservation. A budget sufficient for 100 introductory obligations can support 100 participants with only 20 keys initially available; after 100 qualify the dashboard reports 80 additional compatible keys required. Cheap introductory purchase prices must not be used as unsustainable replacement estimates. Estimates are immutable; budgets can be increased without restart. The total ceiling cannot be lowered below existing underwriting.
5. The administrator sees distinct participants, $5 qualifiers, entitlements, shared available inventory, outstanding rewards, region-aware additional keys, estimated replenishment cost, expenditure, earned liability and total underwriting. The combined campaign panel avoids counting shared GLOBAL inventory twice across regions/periods. Per-period stock totals are shared, not additive. Estimated replenishment cost uses the highest configured unit estimate; supplier prices can differ.
6. **Emergency pause new commitments** stops new enrollment for the selected period without stopping fulfillment or removing old promises. Raising the budget does not silently undo an explicit pause; use **Resume new commitments**. Existing global **Pause** additionally closes the active earning window permanently; pre-cutoff late confirmations and earned gifts survive. Do not use global pause for routine low stock.
7. Future weeks: use **Prepare future weekly funding** with an exact future Monday timestamp, then approve that period's private budget above. Never assume a past week's budget automatically authorizes fresh spending. Existing snapshots are immutable.

## Explicit activation (only when the owner is ready)

Keep the feature off until the owner has uploaded legitimate compatible stock, reviewed funding and deliberately decided to activate:

1. Set `WEEKLY_REWARDS_ENABLED=true` in the approved Netlify **build and server** contexts and rebuild/redeploy. A runtime-only toggle cannot regenerate a homepage built while the flag was off. No banner appears until database approval and verified funding also pass.
2. Verify actual initial GLOBAL inventory and independent funding for both periods, including replacement headroom. Type **`APPROVE FUNDED GRAND OPENING`**, then **Approve funded campaign & publication**. This records the actor/time and removes the preparation pause. **This activates the program; do not click during preparation.** It does not require one stocked key per participant.
3. The approved countdown may appear before Friday; joining starts December 11 00:00 Prague. At Monday December 14 00:00, the database selects $10 rules automatically. Historical progress and gifts remain. The billboard never discloses stock, funded places or participant counts, and uses: “Reach your earning milestone and unlock a mystery Steam game. Your normal earnings stay yours.” Terms disclose verification and potential replenishment delays.
4. Reconcile actual verified provider receipts for each member/period, documenting nonsecret evidence. Confirmed provider credit alone is not settled provider cash. Approval does not allocate or expose an activation key to the user.
5. Once earned AND financially approved, persistent entitlements receive compatible shared keys in **recognition-time FIFO**: entitlement `earned_at`, enrollment `joined_at`, milestone number, entitlement UUID. These are persisted server times. This is not a claim-click race or an untrusted provider timestamp. An incompatible region or unapproved entitlement does not block eligible compatible members. Country-specific keys are preferred before GLOBAL stock when title preference ties; duplicate titles are avoided where possible. A prepared key stays with that entitlement. The member then claims through the existing atomic/idempotent allocation flow.
6. If stock is empty, the user sees **Your game is being prepared**; earned entitlements do not expire. After replenishment, matching runs on import/approval/funding/summary/claim under the same advisory lock. If a replacement costs more than its underwritten estimate, matching waits for extra approved budget. Existing report/replacement procedures remain audited; replacement costs also consume private headroom. No prior key or entitlement is reassigned/deleted.

Setup refuses backdating after Friday begins. If preparation misses the deadline, agree revised dates in a reviewed change rather than editing the clock or historical snapshots. No real key claim or financial transaction is needed for release smoke testing. No marketing email is sent by this release.

## Security maintenance in this release

Next.js 14.2.35 was replaced by pinned **15.5.29**, with compatible React 19 and theme dependencies. Only asynchronous request-context access was adapted; session checks, provider conditions and financial RPC arguments are unchanged. PostCSS and source-map-js were pinned to patched compatible versions; Windows-only cross-spawn build issues were also patched.

Primary references: [Next Windows RCE](https://github.com/vercel/next.js/security/advisories/GHSA-p293-qw3h-jr36), [AVIF optimization RCE](https://github.com/vercel/next.js/security/advisories/GHSA-2xp9-vwfh-vxw4), [SVG optimization RCE](https://github.com/vercel/next.js/security/advisories/GHSA-2464-fhr4-w9xw), [November security release](https://nextjs.org/blog/november-2026-security-release), [Next 15 request API changes](https://nextjs.org/docs/app/guides/upgrading/version-15). Netlify's [adapter uses its Image CDN](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/) rather than the standard image server; live response headers matched that routing. The release patches affected dependencies instead of relying solely on this deployment characteristic.

The remaining production audit finding is [Zod collection resource exhaustion](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). All collection schemas in this release are in administrator-only rewards configuration/import. Requests are authenticated and same-origin; body length and collection counts (200 keys/IDs, 5 providers) are checked **before** Zod traversal. Public provider/financial schemas are scalar objects, and their business validation is unchanged. The high-severity audit entry remains visible; it is not misrepresented as a clean audit or silently hidden through a compatibility import. No Zod major migration was introduced into financial validation.

## Release and rollback

Additive migrations **022 Grand Opening** and **024 Flexible fulfillment** extend existing Weekly Rewards 021. Migration 023 belongs to the separate announcement feature and is not required/applied here. No announcement/SMTP migration is part of this release. Neither migration creates campaigns, funding, keys or allocations or unpauses the program. Protected database function/column/policy fingerprints are compared before/after; existing financial tables are not written.

Record the deployed commit and healthy hosting deploy before release. If a feature regression occurs, keep the program disabled, pause new earning through the audited control if already activated, and use a reviewed forward fix or feature revert **retaining the security dependency patches**. Do not reintroduce the old vulnerable framework as a routine rollback. Never drop schemas, restore an old financial database, delete entitlements/reservations, rotate away decryption keys or force-push. Preserve historical fulfillment and audit evidence. All deployment/activation flags and provider/security values remain independent; this release does not activate the campaign.
