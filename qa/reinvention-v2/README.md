# V2 creative and functional verification

December 8, 2026. Target: `/home/macpro/surveys-prod`, branch `codex/freearn-product-redesign`. V1 remains recoverable at `codex/freearn-redesign-v1-snapshot` (`43c2fa6`). Nothing here is a deployment or production account session.

The subsequent owner-requested hero illustration/copy update is recorded in [hero revision](../hero-revision/README.md), with newer screenshots.

## Results

- **56 test files / 662 tests passed**. Covers existing financial/provider/auth logic plus category keyboard navigation and a read-only tour that never calls a backend. The final test output is in `final/tests.txt`.
- TypeScript and ESLint pass. Production build result/log is in `final/build.txt` and `final/checks.txt`.
- Final public matrix: 9 routes × 2 widths (1440/390) × 2 themes = **36 states**, zero reported Axe A/AA violations, no document overflow, no page errors.
- Final production-component matrix: 15 states × 2 widths × 2 themes = **60 states**, zero reported Axe A/AA violations, no document overflow. Includes empty/funded/pending, form/review/error/loading, long names and destinations, settings/profile and admin unavailable states.
- Additional creative checks: four earning categories in both themes; wallet/activity tour states in both themes; open FAQ; expanded planned-level controls; pause; reduced motion; system-dark following; and 320/390/768/1024/1440 layouts. No page errors, backend API requests, reported violations or headline/document overflow. Reduced motion leaves no running animations.
- Extra responsive sweep: **36 combinations** at 320/768/1024, plus expanded future concepts in both themes and keyboard slider input, all passing.
- Existing signed-out dashboard routes still lead to login; admin returns 404. Auth boundaries were not weakened for visual QA.
- Built-application smoke: homepage and login in both themes, **4 states**, with no browser errors, API requests, overflow or reported Axe violations. See `final/production-smoke.json` and [built homepage](final/production-home-desktop.png).
- Immutable-source comparison and frontend function/gate comparison pass; see `final/source-boundaries.json`.

Axe results are automated checks, not a complete accessibility certification. Provider iframes, live sessions, real earnings and financial settlements were intentionally not exercised. PGlite tests are in-memory tests, not production migrations.

## Visual review and refinement

The full initial implementation was reviewed and then refined in more than two passes. Retained representative evidence:

| Pass | Evidence | Findings / corrections |
| --- | --- | --- |
| First | [Desktop home](pass1/home-1440-light.png), [Mobile dark home](pass1/home-390-dark.png), [Dashboard](pass1/dashboard-funded-1440-light.png), [Auth](pass1/login-1440-dark.png) | Replaced off-screen opacity-hidden reveal behavior with always-visible progressive animation. Reviewed the new blue/art/type identity and distinct page compositions. |
| Second | [Desktop dark home](pass2/home-1440-dark.png), [Mobile home](pass2/home-390-light.png), [Earn](pass2/earn-1440-dark.png), [Wallet review](pass2/wallet-review-390-light.png) | Strengthened early truthful minimum messaging; warmed trust section; recomposed mobile benefits; corrected definition-list semantics and small financial labels. |
| Narrow follow-up | [320px hero](pass2/hero-refined-320.png), [Mobile dashboard](pass2/dashboard-refined-390.png) | Kept the narrow headline on three lines; fitted both actions; gave dashboard art its own lower-right zone; aligned public branding. |

Earlier audit JSON is retained as a historical record, including the definition-list issue detected and subsequently corrected. **Final** JSON and screenshots are in `final/`; do not interpret older pass artifacts as final results. Redundant intermediate screenshots were removed, while representative review evidence and the full final matrix were retained.

## Final screenshot gallery

Suffixes are `1440-light`, `1440-dark`, `390-light`, `390-dark`. Private-screen screenshots use actual production React components with synthetic fixtures and a visible QA label; they are not fictional live activity or payment proof.

| Screen | Examples |
| --- | --- |
| Homepage | [Desktop light](final/home-1440-light.png), [Mobile dark](final/home-390-dark.png) |
| First viewport | [Desktop](final/hero-1440.png), [320px phone](final/hero-320.png) |
| Dashboard | [Desktop light](final/dashboard-funded-1440-light.png), [Mobile dark](final/dashboard-funded-390-dark.png) |
| Earning marketplace | [Desktop dark](final/earn-1440-dark.png), [Mobile light](final/earn-390-light.png) |
| Wallet form | [Desktop light](final/wallet-form-1440-light.png), [Mobile dark](final/wallet-form-390-dark.png) |
| Withdrawal review | [Mobile light](final/wallet-review-390-light.png) |
| Transactions | [Desktop dark](final/activity-funded-1440-dark.png) |
| Auth | [Login desktop dark](final/login-1440-dark.png), [Registration mobile light](final/register-390-light.png) |
| Settings/profile | [Settings](final/settings-1440-light.png), [Profile](final/profile-390-dark.png) |
| Admin | [Control Center](final/admin-control-center-1440-dark.png), [Users](final/admin-users-390-light.png) |
| Interactive product tour | [Wallet](final/product-tour-wallet-light.png), [Activity](final/product-tour-activity-dark.png) |
| Ads category | [Dark category stage](final/category-ads-dark.png) |

Public screenshots are from the locally running real Next application with service configuration disconnected only in its child environment. The public tour is intentionally read-only, shares production presenters, and discloses an illustrative empty account. No real account data is put into marketing.

## Local preview and reproduction

Use Node 22+ (Node 24.22.3 used here), Python 3, Playwright/Chromium and `axe-core`. The QA browser tools can be installed outside the repository; no production dependency was added. Set `PLAYWRIGHT_MODULE`, `AXE_CORE_PATH` and `PLAYWRIGHT_BROWSERS_PATH` if the tooling is outside the module search path.

```bash
cd /home/macpro/surveys-prod
python3 scripts/qa/disconnected-run.py npm run dev -- --hostname 127.0.0.1 --port 3107
```

In another terminal, generate disconnected render fixtures and start the loopback-only fixture server:

```bash
FREEARN_QA_DIR=/tmp/freearn-v2/fixtures npm test -- lib/integration/render.test.tsx lib/integration/redesign.test.tsx --maxWorkers=1
FREEARN_QA_DIR=/tmp/freearn-v2/fixtures python3 scripts/qa/fixture-server.py
```

Run the browser checks from the repository root:

```bash
node scripts/qa/public.cjs
node scripts/qa/components.cjs
node scripts/qa/creative.cjs
node scripts/qa/responsive.cjs
node scripts/qa/boundaries.cjs
```

All default to `qa/reinvention-v2/final`; `FREEARN_SCREENSHOT_DIR` can override the output. Scripts return failure when their checks fail. They block non-loopback browser requests. The fixture server only serves local fixture markup, styles and brand/static assets, never live application data.

Stop dev before building into the same `.next` directory:

```bash
python3 scripts/qa/disconnected-run.py npm run build
python3 scripts/qa/disconnected-run.py npm start -- --hostname 127.0.0.1 --port 3107
```

After starting the production preview, run `node scripts/qa/production.cjs` for the built-page smoke check.

Preview: http://127.0.0.1:3107/ . A disconnected preview intentionally disables authentication and live financial/provider services. Their existing real implementations remain unchanged.

See [creative direction and boundary explanation](../../docs/PRODUCT_REINVENTION_V2.md) and [original asset provenance and generation prompt](../../docs/REINVENTION_ASSETS.md).
